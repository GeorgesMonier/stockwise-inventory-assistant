"""Sesión de PySpark: carga los CSV como vistas temporales y ejecuta Spark SQL."""
import os
import threading
from datetime import date, datetime
from decimal import Decimal

from pyspark.sql import SparkSession


def _clean(v):
    if isinstance(v, (date, datetime)):
        return v.isoformat()[:10]
    if isinstance(v, Decimal):
        return float(v)
    return v


class SparkService:
    def __init__(self, cfg):
        self.data_dir = cfg.DATA_DIR
        self._lock = threading.Lock()
        self.spark = (SparkSession.builder.appName("inventory-assistant").master("local[2]")
                      .config("spark.driver.memory", cfg.SPARK_DRIVER_MEMORY)
                      .config("spark.sql.shuffle.partitions", "4")
                      .config("spark.ui.enabled", "false")
                      .config("spark.sql.session.timeZone", "UTC")
                      .getOrCreate())
        self.spark.sparkContext.setLogLevel("ERROR")
        self.reload()

    def reload(self):
        read = lambda f: self.spark.read.option("header", True).option("inferSchema", True).csv(os.path.join(self.data_dir, f))
        with self._lock:
            read("products.csv").createOrReplaceTempView("products")
            (read("movements.csv").selectExpr("id", "to_date(mov_date) AS mov_date", "product_id", "mov_type", "quantity")
             .createOrReplaceTempView("movements"))

    def sql(self, query):
        with self._lock:
            return [{k: _clean(v) for k, v in row.asDict().items()} for row in self.spark.sql(query).collect()]

    def healthy(self):
        try:
            self.sql("SELECT 1 AS ok")
            return True
        except Exception:
            return False
