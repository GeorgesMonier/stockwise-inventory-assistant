"""Historial de conversaciones en SQLite."""
import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone


class ConversationStore:
    def __init__(self, data_dir):
        os.makedirs(data_dir, exist_ok=True)
        self.path = os.path.join(data_dir, "app.db")
        with self._conn() as c:
            c.executescript("""
            CREATE TABLE IF NOT EXISTS conversations(
                id TEXT PRIMARY KEY, title TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS messages(
                id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id TEXT NOT NULL,
                role TEXT NOT NULL, blocks TEXT NOT NULL, created_at TEXT NOT NULL,
                FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE);
            """)

    def _conn(self):
        c = sqlite3.connect(self.path)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA foreign_keys = ON")
        return c

    @staticmethod
    def _now():
        return datetime.now(timezone.utc).isoformat(timespec="seconds")

    def create(self, title):
        cid, now = uuid.uuid4().hex, self._now()
        with self._conn() as c:
            c.execute("INSERT INTO conversations VALUES (?,?,?,?)", (cid, title[:60], now, now))
        return cid

    def exists(self, cid):
        with self._conn() as c:
            return c.execute("SELECT 1 FROM conversations WHERE id=?", (cid,)).fetchone() is not None

    def add_message(self, cid, role, blocks):
        now = self._now()
        with self._conn() as c:
            c.execute("INSERT INTO messages(conversation_id, role, blocks, created_at) VALUES (?,?,?,?)",
                      (cid, role, json.dumps(blocks, ensure_ascii=False), now))
            c.execute("UPDATE conversations SET updated_at=? WHERE id=?", (now, cid))

    def list(self):
        with self._conn() as c:
            return [dict(r) for r in c.execute(
                "SELECT id, title, updated_at FROM conversations ORDER BY updated_at DESC LIMIT 200")]

    def get(self, cid):
        with self._conn() as c:
            conv = c.execute("SELECT id, title FROM conversations WHERE id=?", (cid,)).fetchone()
            if not conv:
                return None
            msgs = [{"role": r["role"], "blocks": json.loads(r["blocks"])} for r in c.execute(
                "SELECT role, blocks FROM messages WHERE conversation_id=? ORDER BY id", (cid,))]
            return {"id": conv["id"], "title": conv["title"], "messages": msgs}

    def history_text(self, cid, limit=6):
        """Últimos mensajes como texto plano para dar contexto al LLM."""
        conv = self.get(cid)
        out = []
        for m in (conv["messages"] if conv else [])[-limit:]:
            text = " ".join(b["content"] for b in m["blocks"] if b.get("type") == "text")
            if text:
                out.append({"role": m["role"], "content": text})
        return out

    def delete(self, cid):
        with self._conn() as c:
            c.execute("DELETE FROM conversations WHERE id=?", (cid,))
