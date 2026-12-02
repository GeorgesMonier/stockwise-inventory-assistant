"""Catálogo de intenciones: el LLM elige una y extrae parámetros; Spark SQL ejecuta la consulta.
Nunca se ejecuta SQL generado por el modelo (más seguro y predecible)."""

INTENTS = {
    "stock_overview": "Resumen general del stock: unidades totales, nº de productos, valor, agotados y stock bajo.",
    "low_stock": "Productos por debajo del stock mínimo. params: limit (int).",
    "out_of_stock": "Productos agotados (stock 0).",
    "top_sellers": "Ranking de ventas por producto. params: period (month|30d|90d|year), limit (int), "
                   "order (desc = más vendidos, asc = menos vendidos).",
    "rotation": "Rotación de productos (ventas 90 días / stock). params: limit (int), order (desc = mayor, asc = menor).",
    "stockout_risk": "Productos con riesgo de quedarse sin existencias según su ritmo de ventas y plazo de entrega. params: limit.",
    "inventory_evolution": "Evolución del stock total mes a mes (gráfico). params: months (int).",
    "stale_products": "Productos sin ventas desde hace N días. params: days (int).",
    "reorder_suggestion": "Cantidad recomendada a comprar para un horizonte. params: horizon_days (int, 30 = próximo mes).",
    "sales_by_month": "Ventas por mes (gráfico de unidades e ingresos). params: months (int).",
    "category_distribution": "Distribución del inventario por categorías (gráfico).",
    "product_info": "Stock e información de un producto o grupo concreto. params: query (texto del producto).",
    "chat": "Saludos, ayuda, preguntas generales o sobre documentos adjuntos; no requiere consultar datos.",
}

# Ejemplos que se indexan en ChromaDB (búsqueda vectorial) y se usan como few-shot del enrutador.
INTENT_EXAMPLES = [
    {"q": "¿Cuántos productos tenemos actualmente en stock?", "intent": "stock_overview"},
    {"q": "Dame un resumen del inventario", "intent": "stock_overview"},
    {"q": "¿Qué productos están por debajo del stock mínimo?", "intent": "low_stock"},
    {"q": "Productos con stock bajo", "intent": "low_stock"},
    {"q": "¿Qué productos están agotados?", "intent": "out_of_stock"},
    {"q": "¿Cuáles son los productos más vendidos este mes?", "intent": "top_sellers", "params": {"period": "month", "limit": 10}},
    {"q": "Muéstrame los 10 productos más vendidos", "intent": "top_sellers", "params": {"period": "year", "limit": 10}},
    {"q": "¿Qué productos se venden menos?", "intent": "top_sellers", "params": {"period": "90d", "limit": 10, "order": "asc"}},
    {"q": "¿Qué productos tienen mayor rotación?", "intent": "rotation", "params": {"limit": 10, "order": "desc"}},
    {"q": "¿Qué productos rotan menos?", "intent": "rotation", "params": {"limit": 10, "order": "asc"}},
    {"q": "¿Qué artículos tienen riesgo de quedarse sin existencias?", "intent": "stockout_risk"},
    {"q": "Muéstrame la evolución del inventario durante los últimos seis meses", "intent": "inventory_evolution", "params": {"months": 6}},
    {"q": "¿Cómo ha evolucionado el stock este año?", "intent": "inventory_evolution", "params": {"months": 12}},
    {"q": "¿Qué productos llevan más de 90 días sin venderse?", "intent": "stale_products", "params": {"days": 90}},
    {"q": "Productos sin movimiento en los últimos 60 días", "intent": "stale_products", "params": {"days": 60}},
    {"q": "¿Qué cantidad deberíamos comprar para el próximo mes?", "intent": "reorder_suggestion", "params": {"horizon_days": 30}},
    {"q": "¿Qué debo reponer para las próximas dos semanas?", "intent": "reorder_suggestion", "params": {"horizon_days": 14}},
    {"q": "Muéstrame las ventas por meses", "intent": "sales_by_month", "params": {"months": 12}},
    {"q": "¿Cómo han ido las ventas en los últimos tres meses?", "intent": "sales_by_month", "params": {"months": 3}},
    {"q": "¿Cómo se reparte el inventario por categorías?", "intent": "category_distribution"},
    {"q": "¿Cuántas unidades tenemos de auriculares?", "intent": "product_info", "params": {"query": "auriculares"}},
    {"q": "Stock de productos de limpieza", "intent": "product_info", "params": {"query": "limpieza"}},
    {"q": "Hola, ¿qué puedes hacer?", "intent": "chat"},
    {"q": "Gracias", "intent": "chat"},
]
