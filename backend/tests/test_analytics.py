import pytest
from pyspark.sql import SparkSession

from app.services.analytics import Analytics


class SparkAdapter:
    def __init__(self, session):
        self.session = session

    def sql(self, query):
        return [row.asDict() for row in self.session.sql(query).collect()]


@pytest.fixture(scope="module")
def spark():
    session = (
        SparkSession.builder.master("local[1]")
        .appName("inventory-assistant-tests")
        .config("spark.ui.enabled", "false")
        .config("spark.sql.shuffle.partitions", "1")
        .getOrCreate()
    )
    session.sparkContext.setLogLevel("ERROR")
    yield session
    session.stop()


@pytest.fixture
def analytics(spark):
    current_date = spark.sql("SELECT current_date() AS today").first()["today"]
    products = [
        ("P001", "Teclado", "Oficina", 2, 5, 20.0, 10.0, "Proveedor A", 5),
        ("P002", "Ratón", "Oficina", 12, 8, 12.0, 6.0, "Proveedor B", 7),
        ("P003", "Monitor", "Electrónica", 0, 4, 150.0, 100.0, "Proveedor C", 10),
    ]
    movements = [
        (1, current_date.replace(day=1), "P001", "VENTA", -3),
        (2, current_date, "P002", "VENTA", -5),
    ]
    spark.createDataFrame(
        products,
        ["id", "name", "category", "stock", "min_stock", "unit_price", "unit_cost", "supplier", "lead_time_days"],
    ).createOrReplaceTempView("products")
    spark.createDataFrame(
        movements, ["id", "mov_date", "product_id", "mov_type", "quantity"]
    ).createOrReplaceTempView("movements")
    return Analytics(SparkAdapter(spark), vectors=None)


def test_low_stock_query_returns_limited_rows_and_status(analytics):
    result = analytics.run("low_stock", {"limit": 1})

    block = result["blocks"][0]
    assert block["type"] == "table"
    assert len(block["rows"]) == 1
    assert block["rows"][0]["id"] == "P003"
    assert block["rows"][0]["status"] == "Agotado"


def test_top_sellers_query_aggregates_sales_in_period(analytics):
    result = analytics.run("top_sellers", {"period": "month", "limit": 10})

    rows = result["blocks"][0]["rows"]
    assert rows[0]["id"] == "P002"
    assert rows[0]["units"] == 5
    assert rows[0]["revenue"] == 60.0
