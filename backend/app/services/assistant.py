"""Orquestador: pregunta -> intención (LLM + ChromaDB) -> Spark SQL -> bloques de respuesta."""
import json
import logging
import re

from .analytics import norm, text
from .intents import INTENTS

log = logging.getLogger(__name__)

NUMBER_WORDS = {"dos": 2, "tres": 3, "cuatro": 4, "cinco": 5, "seis": 6, "siete": 7, "ocho": 8,
                "diez": 10, "doce": 12, "quince": 15}

ROUTER_PROMPT = """Eres el enrutador de un asistente de inventario. Elige UNA intención del catálogo y extrae sus parámetros de la pregunta.
Responde SOLO con JSON: {{"intent": "<nombre>", "params": {{...}}}}. Si la pregunta no necesita datos del inventario, usa "chat".

Catálogo:
{catalog}

Ejemplos:
{examples}
"""

CHAT_PROMPT = """Eres el asistente inteligente de inventario de una empresa. Responde en español, de forma breve y cordial.
Puedes consultar stock, stock mínimo, ventas, rotación, riesgo de rotura, evolución del inventario, productos sin ventas
y sugerir compras, mostrando tablas y gráficos en el chat. No inventes datos de inventario: si te piden cifras, indica que las
consultarás. Si hay fragmentos de documentos adjuntos, úsalos para responder.{context}"""

NARRATE_PROMPT = """Eres un analista de inventario. Con los datos siguientes, redacta en español 2-3 frases claras para el usuario:
responde a su pregunta y destaca lo más importante. Usa SOLO cifras que aparezcan en los datos. Sin listas ni saludos.

Pregunta: {question}
Resumen: {summary}
Datos (muestra): {sample}"""

HELP_TEXT = ("Puedo ayudarte con el stock actual, productos bajo el mínimo, más vendidos, rotación, riesgo de rotura, "
             "evolución del inventario, productos sin ventas y compras recomendadas. Pregúntame lo que necesites.")

KEYWORDS = [  # respaldo si el modelo no está disponible
    (("por mes", "por meses", "mensual", "ventas del ano", "evolucion de las ventas"), "sales_by_month"),
    (("evolucion", "ultimos meses", "historico del stock"), "inventory_evolution"),
    (("sin venderse", "sin vender", "sin movimiento", "sin ventas", "obsolet"), "stale_products"),
    (("comprar", "reponer", "reposicion", "pedido"), "reorder_suggestion"),
    (("riesgo", "quedarse sin", "rotura"), "stockout_risk"),
    (("rotacion", "rotan"), "rotation"),
    (("agotad", "sin stock", "sin existencias"), "out_of_stock"),
    (("minimo", "stock bajo", "bajo stock", "poco stock"), "low_stock"),
    (("categoria",), "category_distribution"),
    (("vendid", "mas ventas", "top "), "top_sellers"),
    (("cuantos productos", "cuantas unidades", "stock total", "resumen", "en stock"), "stock_overview"),
]


class Assistant:
    def __init__(self, cfg, llm, vectors, analytics):
        self.cfg, self.llm, self.vectors, self.analytics = cfg, llm, vectors, analytics

    # ---------- API pública ----------
    def respond(self, message, history):
        try:
            intent, params = self.route(message, history)
            log.info("intent=%s params=%s", intent, params)
            if intent == "chat":
                return [text(self.chat_reply(message, history))]
            result = self.analytics.run(intent, params)
            blocks = list(result["blocks"])
            blocks.insert(0, text(self.narrate(message, result)))
            return blocks
        except Exception:
            log.exception("Error al responder")
            return [text("No he podido completar la consulta. Revisa que el backend, Spark y el modelo estén "
                         "en marcha (Configuración muestra su estado) e inténtalo de nuevo.")]

    # ---------- enrutado ----------
    def route(self, message, history):
        examples = self.vectors.similar_intents(message, 4)
        if self.llm.available():
            try:
                shots = "\n".join(
                    f'Pregunta: {e["document"]}\n=> {{"intent": "{e["metadata"].get("intent")}", "params": {e["metadata"].get("params", "{}")}}}'
                    for e in examples)
                catalog = "\n".join(f"- {k}: {v}" for k, v in INTENTS.items())
                msgs = [{"role": "system", "content": ROUTER_PROMPT.format(catalog=catalog, examples=shots or "(ninguno)")}]
                msgs += history[-4:] + [{"role": "user", "content": message}]
                data = json.loads(self.llm.chat(msgs, json_mode=True, temperature=0, max_tokens=200))
                if data.get("intent") in INTENTS:
                    return data["intent"], data.get("params") if isinstance(data.get("params"), dict) else {}
            except Exception as exc:
                log.warning("Enrutado con LLM fallido, uso respaldo: %s", exc)
        if examples and examples[0]["distance"] < 0.35:  # respaldo 1: ejemplo más parecido en ChromaDB
            meta = examples[0]["metadata"]
            return meta["intent"], json.loads(meta.get("params", "{}"))
        return self.keyword_route(message)             # respaldo 2: palabras clave

    def keyword_route(self, message):
        t = norm(message)
        num = re.search(r"\b(\d+)\b", t)
        word = next((v for k, v in NUMBER_WORDS.items() if re.search(rf"\b{k}\b", t)), None)
        value = int(num.group(1)) if num else word
        for keys, intent in KEYWORDS:
            if any(k in t for k in keys):
                params = {}
                if value:
                    params = {"stale_products": {"days": value}, "inventory_evolution": {"months": value},
                              "sales_by_month": {"months": value}, "top_sellers": {"limit": value},
                              "rotation": {"limit": value}, "reorder_suggestion": {"horizon_days": value}}.get(intent, {})
                if intent == "top_sellers":
                    params.setdefault("period", "month" if "mes" in t else "year")
                    if any(k in t for k in ("menos vendid", "menos se vend")):
                        params["order"] = "asc"
                if intent == "rotation" and "menor" in t:
                    params["order"] = "asc"
                return intent, params
        return ("product_info", {"query": message}) if len(t.split()) <= 4 and not t.startswith(("hola", "gracias")) else ("chat", {})

    # ---------- texto ----------
    def chat_reply(self, message, history):
        if not self.llm.available():
            return "¡Hola! Soy tu asistente de inventario. " + HELP_TEXT
        docs = self.vectors.search_documents(message, 3)
        ctx = "\n\nFragmentos de documentos adjuntos:\n" + "\n---\n".join(docs) if docs else ""
        msgs = [{"role": "system", "content": CHAT_PROMPT.format(context=ctx)}] + history[-6:] + [{"role": "user", "content": message}]
        try:
            return self.llm.chat(msgs, temperature=0.4, max_tokens=500)
        except Exception as exc:
            log.warning("Respuesta de chat fallida: %s", exc)
            return "¡Hola! Soy tu asistente de inventario. " + HELP_TEXT

    def narrate(self, question, result):
        summary = result["summary"]
        if not (self.cfg.LLM_NARRATE and self.llm.available()):
            return summary
        sample = []
        for b in result["blocks"]:
            if b["type"] == "table":
                sample += b["rows"][:8]
            elif b["type"] == "chart":
                sample.append({"labels": b["labels"], "datasets": [{d["label"]: d["data"]} for d in b["datasets"]]})
        try:
            out = self.llm.chat([{"role": "user", "content": NARRATE_PROMPT.format(
                question=question, summary=summary, sample=json.dumps(sample, ensure_ascii=False)[:3500])}],
                temperature=0.3, max_tokens=250)
            return out or summary
        except Exception as exc:
            log.warning("Narración con LLM fallida: %s", exc)
            return summary
