from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from flask import Flask

from app.api.routes import api


@pytest.fixture
def client_and_services():
    store = Mock()
    store.exists.return_value = False
    store.create.return_value = "conversation-1"
    store.history_text.return_value = []
    assistant = Mock()
    assistant.respond.return_value = [{"type": "text", "content": "Hay 14 unidades."}]
    analytics = Mock()
    analytics.inventory_table.return_value = {"type": "table", "rows": []}

    app = Flask(__name__)
    app.config["TESTING"] = True
    app.extensions["svc"] = SimpleNamespace(store=store, assistant=assistant, analytics=analytics)
    app.register_blueprint(api)
    return app.test_client(), store, assistant, analytics


def test_chat_rejects_empty_message(client_and_services):
    client, store, _, _ = client_and_services

    response = client.post("/api/chat", json={"message": "  "})

    assert response.status_code == 400
    assert response.get_json()["error"] == "El mensaje está vacío"
    store.create.assert_not_called()


def test_chat_saves_user_and_assistant_messages(client_and_services):
    client, store, assistant, _ = client_and_services

    response = client.post("/api/chat", json={"message": "  ¿Cuánto stock hay?  "})

    assert response.status_code == 200
    assert response.get_json() == {
        "conversation_id": "conversation-1",
        "blocks": [{"type": "text", "content": "Hay 14 unidades."}],
    }
    store.add_message.assert_any_call(
        "conversation-1", "user", [{"type": "text", "content": "¿Cuánto stock hay?"}]
    )
    store.add_message.assert_any_call(
        "conversation-1", "assistant", [{"type": "text", "content": "Hay 14 unidades."}]
    )
    assistant.respond.assert_called_once_with("¿Cuánto stock hay?", [])


def test_inventory_endpoint_returns_analytics_result(client_and_services):
    client, _, _, analytics = client_and_services

    response = client.get("/api/inventory")

    assert response.status_code == 200
    assert response.get_json() == {"type": "table", "rows": []}
    analytics.inventory_table.assert_called_once_with()
