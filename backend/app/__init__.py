import logging
from types import SimpleNamespace

from flask import Flask
from flask_cors import CORS

from .api.routes import api
from .core.config import Config
from .data.seed import ensure_data
from .infrastructure.llm import LLMService
from .infrastructure.spark_service import SparkService
from .infrastructure.vectors import VectorStore
from .repositories.conversation_store import ConversationStore
from .services.analytics import Analytics
from .services.assistant import Assistant


def create_app():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    cfg = Config
    ensure_data(cfg.DATA_DIR)

    llm = LLMService(cfg)
    spark = SparkService(cfg)
    vectors = VectorStore(cfg, llm)
    analytics = Analytics(spark, vectors)
    vectors.start(analytics.all_products)   # indexado en segundo plano; el chat funciona mientras tanto

    app = Flask(__name__)
    CORS(app)
    app.extensions["svc"] = SimpleNamespace(
        cfg=cfg, llm=llm, spark=spark, vectors=vectors, analytics=analytics,
        store=ConversationStore(cfg.DATA_DIR), assistant=Assistant(cfg, llm, vectors, analytics))
    app.register_blueprint(api)
    return app
