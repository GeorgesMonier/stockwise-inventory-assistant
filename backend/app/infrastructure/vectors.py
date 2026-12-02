"""ChromaDB: intenciones (enrutado), catálogo de productos (búsqueda semántica) y documentos adjuntos."""
import json
import logging
import threading
import time

import chromadb

from ..services.intents import INTENT_EXAMPLES

log = logging.getLogger(__name__)


class VectorStore:
    def __init__(self, cfg, llm):
        self.cfg, self.llm = cfg, llm
        self.client = None
        self.ready = False
        self._lock = threading.Lock()

    # ---- conexión e indexado (en segundo plano, con reintentos) ----
    def start(self, product_rows_fn):
        threading.Thread(target=self._bootstrap, args=(product_rows_fn,), daemon=True).start()

    def _bootstrap(self, product_rows_fn):
        for attempt in range(60):
            try:
                self.client = chromadb.HttpClient(host=self.cfg.CHROMA_HOST, port=self.cfg.CHROMA_PORT)
                self.client.heartbeat()
                self._col("intents").upsert(
                    ids=[f"i{i}" for i in range(len(INTENT_EXAMPLES))],
                    documents=[e["q"] for e in INTENT_EXAMPLES],
                    embeddings=self.llm.embed([e["q"] for e in INTENT_EXAMPLES]),
                    metadatas=[{"intent": e["intent"], "params": json.dumps(e.get("params", {}))}
                               for e in INTENT_EXAMPLES])
                self.index_products(product_rows_fn())
                self.ready = True
                log.info("ChromaDB listo")
                return
            except Exception as exc:  # Chroma u Ollama aún arrancando o modelo sin descargar
                log.warning("ChromaDB/embeddings no disponibles (intento %s): %s", attempt + 1, exc)
                time.sleep(10)

    def _col(self, name):
        return self.client.get_or_create_collection(name, metadata={"hnsw:space": "cosine"}, embedding_function=None)

    def index_products(self, rows):
        docs = [f"{r['name']} ({r['category']})" for r in rows]
        self._col("products").upsert(ids=[r["id"] for r in rows], documents=docs, embeddings=self.llm.embed(docs))

    # ---- consultas (devuelven [] si Chroma no está disponible) ----
    def similar_intents(self, text, k=4):
        return self._query("intents", text, k)

    def search_products(self, text, k=5):
        return [r["id"] for r in self._query("products", text, k, with_ids=True) if r["distance"] < 0.65]

    def search_documents(self, text, k=3):
        return [r["document"] for r in self._query("documents", text, k) if r["distance"] < 0.75]

    def add_document(self, name, text):
        chunks = [text[i:i + 900] for i in range(0, len(text), 800)][:200]
        if not chunks:
            return 0
        with self._lock:
            self._col("documents").upsert(
                ids=[f"{name}:{i}" for i in range(len(chunks))], documents=chunks,
                embeddings=self.llm.embed(chunks), metadatas=[{"source": name}] * len(chunks))
        return len(chunks)

    def _query(self, name, text, k, with_ids=False):
        if not self.ready:
            return []
        try:
            res = self._col(name).query(query_embeddings=self.llm.embed([text]), n_results=k)
            out = []
            for i, doc in enumerate(res["documents"][0]):
                item = {"document": doc, "distance": res["distances"][0][i],
                        "metadata": (res.get("metadatas") or [[{}]])[0][i] or {}}
                if with_ids:
                    item["id"] = res["ids"][0][i]
                out.append(item)
            return out
        except Exception as exc:
            log.warning("Consulta a ChromaDB fallida: %s", exc)
            return []
