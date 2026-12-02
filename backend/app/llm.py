"""Cliente de Ollama (Qwen3 8B) para chat y embeddings."""
import re
import time

import requests

_THINK = re.compile(r"<think>.*?</think>", re.S)


class LLMService:
    def __init__(self, cfg):
        self.url = cfg.OLLAMA_URL.rstrip("/")
        self.model = cfg.LLM_MODEL
        self.embed_model = cfg.EMBED_MODEL
        self.timeout = cfg.LLM_TIMEOUT
        self._status = (0.0, False)

    def chat(self, messages, json_mode=False, temperature=0.2, max_tokens=700):
        payload = {
            "model": self.model, "messages": messages, "stream": False,
            "think": False,  # Qwen3: sin cadena de razonamiento visible (más rápido)
            "options": {"temperature": temperature, "num_predict": max_tokens},
        }
        if json_mode:
            payload["format"] = "json"
        r = requests.post(f"{self.url}/api/chat", json=payload, timeout=self.timeout)
        r.raise_for_status()
        return _THINK.sub("", r.json()["message"]["content"]).strip()

    def embed(self, texts):
        r = requests.post(f"{self.url}/api/embed", json={"model": self.embed_model, "input": texts}, timeout=120)
        r.raise_for_status()
        return r.json()["embeddings"]

    def available(self):
        """True si Ollama responde y el modelo está descargado (resultado en caché 10 s)."""
        ts, ok = self._status
        if time.time() - ts < 10:
            return ok
        try:
            r = requests.get(f"{self.url}/api/tags", timeout=3)
            names = [m["name"] for m in r.json().get("models", [])]
            ok = any(n == self.model or n == f"{self.model}:latest" for n in names)
        except Exception:
            ok = False
        self._status = (time.time(), ok)
        return ok
