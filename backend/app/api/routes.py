import logging
import os

from flask import Blueprint, current_app, jsonify, request

from ..data.seed import generate

log = logging.getLogger(__name__)
api = Blueprint("api", __name__, url_prefix="/api")


def svc():
    return current_app.extensions["svc"]


@api.get("/health")
def health():
    s = svc()
    return jsonify(spark=s.spark.healthy(), chroma=s.vectors.ready, llm=s.llm.available(), model=s.cfg.LLM_MODEL)


@api.post("/chat")
def chat():
    s = svc()
    data = request.get_json(force=True, silent=True) or {}
    message = (data.get("message") or "").strip()
    if not message:
        return jsonify(error="El mensaje está vacío"), 400
    cid = data.get("conversation_id")
    if not cid or not s.store.exists(cid):
        cid = s.store.create(message)
    history = s.store.history_text(cid)
    s.store.add_message(cid, "user", [{"type": "text", "content": message}])
    blocks = s.assistant.respond(message, history)
    s.store.add_message(cid, "assistant", blocks)
    return jsonify(conversation_id=cid, blocks=blocks)


@api.post("/upload")
def upload():
    s = svc()
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify(error="No se recibió ningún archivo"), 400
    name = os.path.basename(f.filename)
    if not name.lower().endswith((".txt", ".md", ".csv", ".json")):
        return jsonify(error="Formato no soportado. Usa .txt, .md, .csv o .json"), 415
    raw = f.read(300_000)
    updir = os.path.join(s.cfg.DATA_DIR, "uploads")
    os.makedirs(updir, exist_ok=True)
    with open(os.path.join(updir, name), "wb") as out:
        out.write(raw)
    try:
        chunks = s.vectors.add_document(name, raw.decode("utf-8", errors="ignore")) if s.vectors.ready else 0
    except Exception as exc:
        log.warning("No se pudo indexar %s: %s", name, exc)
        chunks = 0
    msg = (f"He recibido «{name}» y lo he indexado ({chunks} fragmentos). Ya puedes preguntarme por su contenido."
           if chunks else f"He guardado «{name}», pero la búsqueda vectorial aún no está disponible para indexarlo.")
    return jsonify(filename=name, chunks=chunks, blocks=[{"type": "text", "content": msg}])


@api.get("/dashboard")
def dashboard():
    return jsonify(svc().analytics.dashboard())


@api.get("/analytics")
def analytics():
    return jsonify(svc().analytics.analytics_page())


@api.get("/inventory")
def inventory():
    return jsonify(svc().analytics.inventory_table())


@api.get("/products")
def products():
    return jsonify(svc().analytics.products_table())


@api.get("/movements")
def movements():
    return jsonify(svc().analytics.movements_table())


@api.get("/conversations")
def conversations():
    return jsonify(svc().store.list())


@api.get("/conversations/<cid>")
def conversation(cid):
    conv = svc().store.get(cid)
    return (jsonify(conv), 200) if conv else (jsonify(error="No existe"), 404)


@api.delete("/conversations/<cid>")
def delete_conversation(cid):
    svc().store.delete(cid)
    return "", 204


@api.post("/admin/reseed")
def reseed():
    s = svc()
    products, movements = generate(s.cfg.DATA_DIR)
    s.spark.reload()
    if s.vectors.ready:
        try:
            s.vectors.index_products(s.analytics.all_products())
        except Exception as exc:
            log.warning("Reindexado fallido: %s", exc)
    return jsonify(products=products, movements=movements)
