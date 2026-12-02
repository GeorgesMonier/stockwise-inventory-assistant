"""Consultas de inventario en Spark SQL. Cada intención devuelve {"summary": str, "blocks": [...]}.

Bloques (contrato con el frontend):
  text   {type, content}
  table  {type, title?, columns:[{key,label,kind}], rows:[...]}     kind: text|int|num|money|pct|date|badge
  chart  {type, chart: line|bar|doughnut, title?, labels, datasets:[{label,data,type?,axis?}]}
  kpis   {type, items:[{label,value,hint?,tone?}]}
"""
import re
import unicodedata

MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
PERIODS = {
    "month": ("m.mov_date >= trunc(current_date(), 'MM')", "este mes"),
    "30d": ("m.mov_date >= date_sub(current_date(), 30)", "los últimos 30 días"),
    "90d": ("m.mov_date >= date_sub(current_date(), 90)", "los últimos 90 días"),
    "year": ("m.mov_date >= date_sub(current_date(), 365)", "el último año"),
}


def n(v):
    return f"{int(round(v or 0)):,}".replace(",", ".")


def eur(v):
    return f"{(v or 0):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".") + " €"


def clamp(v, default, lo, hi):
    try:
        return max(lo, min(hi, int(v)))
    except (TypeError, ValueError):
        return default


def month_label(ym):
    y, m = ym.split("-")
    return f"{MONTHS[int(m) - 1]} {y}"


def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s).lower()) if unicodedata.category(c) != "Mn")


def table(title, cols, rows):
    return {"type": "table", "title": title,
            "columns": [{"key": k, "label": l, "kind": kd} for k, l, kd in cols], "rows": rows}


def text(content):
    return {"type": "text", "content": content}


class Analytics:
    def __init__(self, spark, vectors):
        self.spark, self.vectors = spark, vectors

    def run(self, intent, params):
        fn = getattr(self, f"intent_{intent}", None)
        if not fn:
            return {"summary": "No reconozco esa consulta.", "blocks": []}
        return fn(**{k: v for k, v in (params or {}).items() if k in fn.__code__.co_varnames[1:fn.__code__.co_argcount]})

    # ---------- piezas reutilizables ----------
    def kpi_row(self):
        r = self.spark.sql("""
            SELECT COUNT(*) AS products, COALESCE(SUM(stock),0) AS units,
                   COALESCE(SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END),0) AS out_of_stock,
                   COALESCE(SUM(CASE WHEN stock > 0 AND stock < min_stock THEN 1 ELSE 0 END),0) AS low_stock,
                   ROUND(COALESCE(SUM(stock * unit_cost),0), 2) AS value FROM products""")[0]
        return r

    def kpis_block(self):
        r = self.kpi_row()
        return {"type": "kpis", "items": [
            {"label": "Stock total", "value": n(r["units"]), "hint": "unidades"},
            {"label": "Productos", "value": n(r["products"]), "hint": "referencias activas"},
            {"label": "Stock bajo", "value": n(r["low_stock"]), "hint": "bajo el mínimo",
             "tone": "warn" if r["low_stock"] else "good"},
            {"label": "Agotados", "value": n(r["out_of_stock"]), "hint": "sin existencias",
             "tone": "danger" if r["out_of_stock"] else "good"},
            {"label": "Valor del inventario", "value": eur(r["value"]), "hint": "a coste"},
        ]}

    def all_products(self):
        return self.spark.sql("""SELECT id, name, category, stock, min_stock, unit_price, supplier, lead_time_days
                                 FROM products ORDER BY id""")

    @staticmethod
    def status(stock, min_stock):
        return "Agotado" if stock == 0 else ("Bajo" if stock < min_stock else "OK")

    # ---------- intenciones ----------
    def intent_stock_overview(self):
        r = self.kpi_row()
        return {"summary": f"Hay {n(r['units'])} unidades en stock repartidas en {n(r['products'])} productos "
                           f"(valor a coste: {eur(r['value'])}). {n(r['low_stock'])} están por debajo del mínimo "
                           f"y {n(r['out_of_stock'])} agotados.",
                "blocks": [self.kpis_block()]}

    def intent_low_stock(self, limit=50):
        limit = clamp(limit, 50, 1, 200)
        rows = self.spark.sql(f"""
            SELECT id, name, category, stock, min_stock, (min_stock - stock) AS deficit FROM products
            WHERE stock < min_stock ORDER BY stock / min_stock ASC, name LIMIT {limit}""")
        for r in rows:
            r["status"] = self.status(r["stock"], r["min_stock"])
        if not rows:
            return {"summary": "Ningún producto está por debajo del stock mínimo.", "blocks": []}
        return {"summary": f"{len(rows)} productos están por debajo del stock mínimo; "
                           f"{sum(1 for r in rows if r['stock'] == 0)} de ellos agotados.",
                "blocks": [table("Productos bajo el stock mínimo", [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                    ("stock", "Stock", "int"), ("min_stock", "Mínimo", "int"), ("deficit", "Faltan", "int"),
                    ("status", "Estado", "badge")], rows)]}

    def intent_out_of_stock(self):
        rows = self.spark.sql("""SELECT id, name, category, min_stock, supplier, lead_time_days
                                 FROM products WHERE stock = 0 ORDER BY name""")
        if not rows:
            return {"summary": "No hay productos agotados.", "blocks": []}
        return {"summary": f"Hay {len(rows)} productos agotados.",
                "blocks": [table("Productos agotados", [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                    ("min_stock", "Mínimo", "int"), ("supplier", "Proveedor", "text"),
                    ("lead_time_days", "Plazo (días)", "int")], rows)]}

    def intent_top_sellers(self, period="month", limit=10, order="desc"):
        period = period if period in PERIODS else "month"
        limit, order = clamp(limit, 10, 1, 50), ("ASC" if str(order).lower() == "asc" else "DESC")
        cond, label = PERIODS[period]
        where = "WHERE COALESCE(s.units,0) > 0" if order == "DESC" else ""
        rows = self.spark.sql(f"""
            SELECT p.id, p.name, p.category, COALESCE(s.units,0) AS units,
                   ROUND(COALESCE(s.units,0) * p.unit_price, 2) AS revenue
            FROM products p LEFT JOIN (
                SELECT m.product_id, SUM(-m.quantity) AS units FROM movements m
                WHERE m.mov_type = 'VENTA' AND {cond} GROUP BY m.product_id) s ON s.product_id = p.id
            {where} ORDER BY units {order}, p.name LIMIT {limit}""")
        title = ("Productos más vendidos " if order == "DESC" else "Productos menos vendidos ") + label
        if not rows:
            return {"summary": f"No hay ventas registradas en {label}.", "blocks": []}
        top = rows[0]
        return {"summary": f"{'Más' if order == 'DESC' else 'Menos'} vendido en {label}: {top['name']} "
                           f"con {n(top['units'])} unidades ({eur(top['revenue'])}).",
                "blocks": [table(title, [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                    ("units", "Unidades", "int"), ("revenue", "Ingresos", "money")], rows)]}

    def intent_rotation(self, limit=10, order="desc"):
        limit, order = clamp(limit, 10, 1, 50), ("ASC" if str(order).lower() == "asc" else "DESC")
        rows = self.spark.sql(f"""
            SELECT p.id, p.name, p.category, p.stock, COALESCE(s.units,0) AS units_90d,
                   ROUND(COALESCE(s.units,0) / GREATEST(p.stock,1), 2) AS rotation
            FROM products p LEFT JOIN (
                SELECT product_id, SUM(-quantity) AS units FROM movements
                WHERE mov_type = 'VENTA' AND mov_date >= date_sub(current_date(), 90) GROUP BY product_id) s
              ON s.product_id = p.id
            ORDER BY rotation {order}, p.name LIMIT {limit}""")
        return {"summary": f"Rotación = unidades vendidas en 90 días / stock actual. "
                           f"{'Mayor' if order == 'DESC' else 'Menor'} rotación: {rows[0]['name']} ({rows[0]['rotation']}).",
                "blocks": [table("Rotación de productos (90 días)", [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                    ("stock", "Stock", "int"), ("units_90d", "Vendidas 90 d", "int"), ("rotation", "Rotación", "num")], rows)]}

    def intent_stockout_risk(self, limit=15):
        limit = clamp(limit, 15, 1, 50)
        rows = self.spark.sql(f"""
            WITH s AS (SELECT product_id, SUM(-quantity) / 30.0 AS daily FROM movements
                       WHERE mov_type = 'VENTA' AND mov_date >= date_sub(current_date(), 30) GROUP BY product_id)
            SELECT p.id, p.name, p.stock, p.lead_time_days, ROUND(s.daily, 2) AS daily_sales,
                   ROUND(p.stock / s.daily, 1) AS days_cover
            FROM products p JOIN s ON s.product_id = p.id
            WHERE s.daily > 0 AND p.stock / s.daily < p.lead_time_days + 7
            ORDER BY days_cover ASC LIMIT {limit}""")
        for r in rows:
            r["risk"] = "Crítico" if r["days_cover"] < r["lead_time_days"] else "Alto"
        if not rows:
            return {"summary": "Ningún producto tiene riesgo de rotura de stock a corto plazo.", "blocks": []}
        crit = sum(1 for r in rows if r["risk"] == "Crítico")
        return {"summary": f"{len(rows)} productos podrían quedarse sin existencias antes de que llegue una reposición "
                           f"({crit} en nivel crítico: el stock no cubre ni el plazo de entrega).",
                "blocks": [table("Riesgo de desabastecimiento", [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("stock", "Stock", "int"),
                    ("daily_sales", "Ventas/día", "num"), ("days_cover", "Cobertura (días)", "num"),
                    ("lead_time_days", "Plazo (días)", "int"), ("risk", "Riesgo", "badge")], rows)]}

    def evolution_data(self, months):
        months = clamp(months, 6, 1, 24)
        total = self.kpi_row()["units"]
        net = {r["month"]: r["net"] for r in self.spark.sql(
            "SELECT date_format(mov_date, 'yyyy-MM') AS month, SUM(quantity) AS net FROM movements GROUP BY 1")}
        cur = self.spark.sql("SELECT date_format(current_date(), 'yyyy-MM') AS m")[0]["m"]
        y, m = map(int, cur.split("-"))
        keys = []
        for _ in range(months):
            keys.append(f"{y:04d}-{m:02d}")
            m -= 1
            if m == 0:
                y, m = y - 1, 12
        keys.reverse()
        values, after = [], 0
        for k in reversed(keys):          # stock fin de mes = stock actual - movimientos posteriores
            values.append(total - after)
            after += net.get(k, 0)
        values.reverse()
        return keys, values

    def intent_inventory_evolution(self, months=6):
        months = clamp(months, 6, 1, 24)
        keys, values = self.evolution_data(months)
        diff = values[-1] - values[0]
        pct = (diff / values[0] * 100) if values[0] else 0
        return {"summary": f"El stock total pasó de {n(values[0])} a {n(values[-1])} unidades en {months} meses "
                           f"({'+' if diff >= 0 else ''}{pct:.1f} %).",
                "blocks": [{"type": "chart", "chart": "line", "title": f"Evolución del inventario ({months} meses)",
                            "labels": [month_label(k) for k in keys],
                            "datasets": [{"label": "Unidades en stock", "data": values}]}]}

    def intent_stale_products(self, days=90):
        days = clamp(days, 90, 7, 365)
        rows = self.spark.sql(f"""
            SELECT p.id, p.name, p.category, p.stock, ROUND(p.stock * p.unit_cost, 2) AS stock_value,
                   MAX(m.mov_date) AS last_sale, DATEDIFF(current_date(), MAX(m.mov_date)) AS days_without_sales
            FROM products p LEFT JOIN movements m ON m.product_id = p.id AND m.mov_type = 'VENTA'
            GROUP BY p.id, p.name, p.category, p.stock, p.unit_cost
            HAVING MAX(m.mov_date) IS NULL OR MAX(m.mov_date) < date_sub(current_date(), {days})
            ORDER BY days_without_sales DESC NULLS FIRST""")
        if not rows:
            return {"summary": f"Todos los productos han tenido ventas en los últimos {days} días.", "blocks": []}
        tied = sum(r["stock_value"] for r in rows)
        return {"summary": f"{len(rows)} productos llevan más de {days} días sin venderse; "
                           f"inmovilizan {eur(tied)} a coste.",
                "blocks": [table(f"Sin ventas en más de {days} días", [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                    ("stock", "Stock", "int"), ("last_sale", "Última venta", "date"),
                    ("days_without_sales", "Días sin vender", "int"), ("stock_value", "Valor inmovilizado", "money")], rows)]}

    def intent_reorder_suggestion(self, horizon_days=30):
        h = clamp(horizon_days, 30, 7, 180)
        rows = self.spark.sql(f"""
            SELECT * FROM (
              SELECT p.id, p.name, p.supplier, p.stock, p.min_stock, p.unit_cost,
                     CAST(ROUND(COALESCE(s.daily,0) * {h}, 0) AS INT) AS forecast,
                     CAST(CEIL(GREATEST(COALESCE(s.daily,0) * {h} + p.min_stock - p.stock, 0)) AS INT) AS suggested
              FROM products p LEFT JOIN (
                  SELECT product_id, SUM(-quantity) / 90.0 AS daily FROM movements
                  WHERE mov_type = 'VENTA' AND mov_date >= date_sub(current_date(), 90) GROUP BY product_id) s
                ON s.product_id = p.id) t
            WHERE suggested > 0 ORDER BY suggested * unit_cost DESC LIMIT 20""")
        for r in rows:
            r["cost"] = round(r["suggested"] * r["unit_cost"], 2)
        if not rows:
            return {"summary": f"El stock actual cubre la demanda prevista para los próximos {h} días.", "blocks": []}
        total = sum(r["cost"] for r in rows)
        return {"summary": f"Para cubrir los próximos {h} días (demanda media de los últimos 90 días + stock mínimo) "
                           f"conviene comprar {n(sum(r['suggested'] for r in rows))} unidades de {len(rows)} productos, "
                           f"≈ {eur(total)} a coste.",
                "blocks": [table(f"Compra sugerida para {h} días", [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("supplier", "Proveedor", "text"),
                    ("stock", "Stock", "int"), ("forecast", f"Demanda {h} d", "int"),
                    ("suggested", "Comprar", "int"), ("cost", "Coste estimado", "money")], rows)]}

    def intent_sales_by_month(self, months=12):
        months = clamp(months, 12, 1, 24)
        rows = self.spark.sql(f"""
            SELECT date_format(m.mov_date, 'yyyy-MM') AS month, SUM(-m.quantity) AS units,
                   ROUND(SUM(-m.quantity * p.unit_price), 2) AS revenue
            FROM movements m JOIN products p ON p.id = m.product_id
            WHERE m.mov_type = 'VENTA' AND m.mov_date >= add_months(trunc(current_date(), 'MM'), -{months - 1})
            GROUP BY 1 ORDER BY 1""")
        if not rows:
            return {"summary": "No hay ventas en el periodo.", "blocks": []}
        best = max(rows, key=lambda r: r["units"])
        return {"summary": f"Mes con más ventas: {month_label(best['month'])} ({n(best['units'])} uds, {eur(best['revenue'])}).",
                "blocks": [{"type": "chart", "chart": "bar", "title": f"Ventas por mes ({months} meses)",
                            "labels": [month_label(r["month"]) for r in rows],
                            "datasets": [{"label": "Unidades", "data": [r["units"] for r in rows]},
                                         {"label": "Ingresos (€)", "data": [r["revenue"] for r in rows],
                                          "type": "line", "axis": "right"}]}]}

    def intent_category_distribution(self):
        rows = self.spark.sql("""SELECT category, SUM(stock) AS units, COUNT(*) AS products,
                                        ROUND(SUM(stock * unit_cost), 2) AS value
                                 FROM products GROUP BY category ORDER BY units DESC""")
        total = sum(r["units"] for r in rows) or 1
        for r in rows:
            r["share"] = round(r["units"] / total * 100, 1)
        return {"summary": f"{rows[0]['category']} concentra el {rows[0]['share']} % de las unidades en stock.",
                "blocks": [{"type": "chart", "chart": "doughnut", "title": "Inventario por categoría (unidades)",
                            "labels": [r["category"] for r in rows],
                            "datasets": [{"label": "Unidades", "data": [r["units"] for r in rows]}]},
                           table("Detalle por categoría", [
                               ("category", "Categoría", "text"), ("products", "Productos", "int"),
                               ("units", "Unidades", "int"), ("share", "% del stock", "pct"),
                               ("value", "Valor a coste", "money")], rows)]}

    def intent_product_info(self, query=""):
        query = str(query or "").strip()
        rows = self.all_products()
        ids = self.vectors.search_products(query) if query else []
        found = [r for r in rows if r["id"] in ids]
        if not found:  # respaldo por palabras clave si Chroma no está disponible
            toks = [t for t in re.split(r"\W+", norm(query)) if len(t) > 2]
            found = [r for r in rows if any(t in norm(r["name"] + " " + r["category"]) for t in toks)] if toks else []
        if not found:
            return {"summary": f"No encontré productos que coincidan con «{query}».", "blocks": []}
        for r in found:
            r["status"] = self.status(r["stock"], r["min_stock"])
        return {"summary": f"Encontré {len(found)} producto(s) para «{query}»; "
                           f"{n(sum(r['stock'] for r in found))} unidades en total.",
                "blocks": [table(f"Resultados para «{query}»", [
                    ("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                    ("stock", "Stock", "int"), ("min_stock", "Mínimo", "int"), ("unit_price", "Precio", "money"),
                    ("status", "Estado", "badge")], found[:15])]}

    # ---------- páginas ----------
    def dashboard(self):
        def sec(res, wide=False):
            return {"block": res["blocks"][0], "wide": wide} if res["blocks"] else None
        evo = self.intent_inventory_evolution(6)
        cat = self.intent_category_distribution()
        sections = [sec(evo, True), sec({"blocks": cat["blocks"][:1]}),
                    sec(self.intent_low_stock(8), True), sec(self.intent_rotation(5, "desc")),
                    sec(self.intent_top_sellers("30d", 5, "desc")), sec(self.intent_top_sellers("90d", 5, "asc"))]
        return {"kpis": self.kpis_block(), "sections": [s for s in sections if s]}

    def analytics_page(self):
        cat = self.intent_category_distribution()
        risk = self.intent_stockout_risk(10)["blocks"] or [text("Sin riesgos de desabastecimiento detectados.")]
        sections = [
            {"block": self.intent_sales_by_month(12)["blocks"][0], "wide": True},
            {"block": self.intent_inventory_evolution(12)["blocks"][0], "wide": True},
            {"block": cat["blocks"][0]}, {"block": cat["blocks"][1]},
            {"block": self.intent_top_sellers("year", 10, "desc")["blocks"][0], "wide": True},
            {"block": risk[0], "wide": True},
        ]
        return {"sections": sections}

    # ---------- tablas de las secciones ----------
    def inventory_table(self):
        rows = self.spark.sql("""SELECT id, name, category, stock, min_stock, ROUND(stock * unit_cost, 2) AS value
                                 FROM products ORDER BY name""")
        for r in rows:
            r["status"] = self.status(r["stock"], r["min_stock"])
        return table(None, [("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                            ("stock", "Stock", "int"), ("min_stock", "Mínimo", "int"), ("value", "Valor a coste", "money"),
                            ("status", "Estado", "badge")], rows)

    def products_table(self):
        rows = self.spark.sql("""
            SELECT p.id, p.name, p.category, p.supplier, p.unit_price, p.unit_cost, p.lead_time_days,
                   COALESCE(s.units, 0) AS sold_30d
            FROM products p LEFT JOIN (SELECT product_id, SUM(-quantity) AS units FROM movements
                 WHERE mov_type = 'VENTA' AND mov_date >= date_sub(current_date(), 30) GROUP BY product_id) s
              ON s.product_id = p.id ORDER BY p.name""")
        return table(None, [("id", "Código", "text"), ("name", "Producto", "text"), ("category", "Categoría", "text"),
                            ("supplier", "Proveedor", "text"), ("unit_price", "Precio", "money"),
                            ("unit_cost", "Coste", "money"), ("lead_time_days", "Plazo (días)", "int"),
                            ("sold_30d", "Vendidas 30 d", "int")], rows)

    def movements_table(self):
        names = {"VENTA": "Venta", "COMPRA": "Compra", "AJUSTE": "Ajuste"}
        rows = self.spark.sql("""SELECT m.id, m.mov_date, m.product_id, p.name, m.mov_type, m.quantity
                                 FROM movements m JOIN products p ON p.id = m.product_id
                                 ORDER BY m.mov_date DESC, m.id DESC LIMIT 1000""")
        for r in rows:
            r["mov_type"] = names.get(r["mov_type"], r["mov_type"])
        return table(None, [("mov_date", "Fecha", "date"), ("product_id", "Código", "text"), ("name", "Producto", "text"),
                            ("mov_type", "Tipo", "badge"), ("quantity", "Cantidad", "int")], rows)
