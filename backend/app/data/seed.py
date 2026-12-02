"""Genera un inventario de ejemplo (products.csv y movements.csv).

Sustituye estos CSV por tus datos reales manteniendo las columnas:
  products.csv : id,name,category,unit_price,unit_cost,stock,min_stock,supplier,lead_time_days
  movements.csv: id,mov_date,product_id,mov_type,quantity
  mov_type = VENTA | COMPRA | AJUSTE  (quantity con signo: ventas negativas)
"""
import csv
import math
import os
import random
from datetime import date, timedelta

CATALOG = {
    "Electrónica": (["Auriculares Bluetooth", "Cargador USB-C 65W", "Ratón inalámbrico", "Teclado mecánico",
                     "Cable HDMI 2m", "Altavoz portátil", "Webcam Full HD", "Batería externa 20000mAh"], (12, 95)),
    "Oficina": (["Papel A4 500 hojas", "Bolígrafos azules (caja)", "Archivador A-Z", "Grapadora",
                 "Cuaderno A5", "Rotuladores fluorescentes", "Notas adhesivas 76x76", "Tóner negro"], (2, 70)),
    "Hogar": (["Lámpara LED de escritorio", "Set de toallas", "Cortina opaca", "Organizador de cajones",
               "Marco de fotos", "Alfombra 120x170", "Perchero de pie", "Reloj de pared"], (8, 80)),
    "Herramientas": (["Taladro percutor", "Juego de destornilladores", "Cinta métrica 5m", "Martillo",
                      "Llave inglesa", "Sierra de mano", "Nivel de burbuja", "Caja de herramientas"], (5, 120)),
    "Limpieza": (["Detergente 5L", "Lejía 2L", "Fregona", "Bolsas de basura 100L",
                  "Guantes de nitrilo", "Limpiacristales", "Papel de cocina", "Desinfectante multiusos"], (1.5, 18)),
    "Alimentación": (["Café en grano 1kg", "Té verde (caja)", "Galletas integrales", "Aceite de oliva 1L",
                      "Pasta 500g", "Arroz 1kg", "Conservas de atún (pack)", "Barritas de cereales"], (1.2, 24)),
}
SUPPLIERS = ["Distribuciones Norte", "Iberomayor", "Suministros Levante", "Global Trade", "ProveeSur"]


def _poisson(rnd, lam):
    if lam <= 0:
        return 0
    limit, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= rnd.random()
        if p <= limit:
            return k
        k += 1


def generate(data_dir, seed=42):
    os.makedirs(data_dir, exist_ok=True)
    rnd = random.Random(seed)
    today = date.today()
    start = today - timedelta(days=365)

    products = []
    n = 0
    for cat, (names, price_range) in CATALOG.items():
        for name in names:
            n += 1
            price = round(rnd.uniform(*price_range), 2)
            base = rnd.choice([0.3, 0.6, 1.0, 2.0, 4.0, 7.0])
            products.append({
                "id": f"P{n:03d}", "name": name, "category": cat, "unit_price": price,
                "unit_cost": round(price * rnd.uniform(0.5, 0.7), 2), "base": base,
                "min_stock": int(max(10, base * 14 * rnd.uniform(0.8, 1.5))),
                "supplier": rnd.choice(SUPPLIERS), "lead_time_days": rnd.choice([3, 5, 7, 10, 14]),
                "mode": "normal",
            })
    picks = rnd.sample(products, 11)
    for p in picks[:4]:
        p["mode"] = "dormant"      # sin ventas en los últimos ~100 días
    for p in picks[4:7]:
        p["mode"] = "stockout"     # sin reposición reciente -> agotados
    for p in picks[7:]:
        p["mode"] = "low"          # reposición cortada -> stock bajo

    stock = {p["id"]: p["min_stock"] * 2 for p in products}
    movements = []
    for d in range(366):
        day = start + timedelta(days=d)
        ago = (today - day).days
        season = 1 + 0.25 * math.sin(2 * math.pi * day.timetuple().tm_yday / 365)
        weekend = 0.5 if day.weekday() >= 5 else 1.0
        for p in products:
            pid, mode = p["id"], p["mode"]
            lam = p["base"] * season * weekend
            if mode == "dormant" and ago < 100:
                lam = 0
            if mode == "stockout" and ago < 75:
                lam *= 0.6
            if mode == "low" and ago < 60:
                lam *= 0.45
            qty = min(_poisson(rnd, lam), stock[pid])
            if mode == "low" and ago < 60:   # se queda por debajo del mínimo, sin llegar a 0
                qty = min(qty, max(0, stock[pid] - int(p["min_stock"] * 0.4)))
            if qty > 0:
                stock[pid] -= qty
                movements.append((day, pid, "VENTA", -qty))
            blocked = (mode == "stockout" and ago < 75) or (mode == "low" and ago < 60)
            if stock[pid] <= p["min_stock"] and not blocked:
                buy = int(p["base"] * 30 + p["min_stock"])
                stock[pid] += buy
                movements.append((day, pid, "COMPRA", buy))
            if stock[pid] > 3 and rnd.random() < 0.003:
                adj = -rnd.randint(1, 3)
                stock[pid] += adj
                movements.append((day, pid, "AJUSTE", adj))

    with open(os.path.join(data_dir, "products.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "name", "category", "unit_price", "unit_cost", "stock", "min_stock", "supplier", "lead_time_days"])
        for p in products:
            w.writerow([p["id"], p["name"], p["category"], p["unit_price"], p["unit_cost"], stock[p["id"]],
                        p["min_stock"], p["supplier"], p["lead_time_days"]])
    with open(os.path.join(data_dir, "movements.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "mov_date", "product_id", "mov_type", "quantity"])
        for i, (day, pid, typ, q) in enumerate(movements, 1):
            w.writerow([i, day.isoformat(), pid, typ, q])
    return len(products), len(movements)


def ensure_data(data_dir):
    if not (os.path.exists(os.path.join(data_dir, "products.csv"))
            and os.path.exists(os.path.join(data_dir, "movements.csv"))):
        generate(data_dir)
