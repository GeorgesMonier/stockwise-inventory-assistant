import os


class Config:
    DATA_DIR = os.getenv("DATA_DIR", "/data")
    OLLAMA_URL = os.getenv("OLLAMA_URL", "http://ollama:11434")
    LLM_MODEL = os.getenv("LLM_MODEL", "qwen3:8b")
    EMBED_MODEL = os.getenv("EMBED_MODEL", "bge-m3")
    LLM_TIMEOUT = int(os.getenv("LLM_TIMEOUT", "240"))
    LLM_NARRATE = os.getenv("LLM_NARRATE", "true").lower() == "true"
    CHROMA_HOST = os.getenv("CHROMA_HOST", "chromadb")
    CHROMA_PORT = int(os.getenv("CHROMA_PORT", "8000"))
    SPARK_DRIVER_MEMORY = os.getenv("SPARK_DRIVER_MEMORY", "1g")
