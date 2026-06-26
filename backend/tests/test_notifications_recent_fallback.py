from __future__ import annotations

from fastapi.testclient import TestClient
from psycopg.errors import ConnectionTimeout

from backend.core.security import get_current_user_id
from backend.main import create_app
from backend.notifications import service


def test_recent_notifications_returns_200_when_repository_times_out(monkeypatch) -> None:
    app = create_app()
    app.dependency_overrides[get_current_user_id] = lambda: "00000000-0000-0000-0000-000000000123"

    def raise_timeout(*args, **kwargs):
        raise ConnectionTimeout("db timeout")

    monkeypatch.setattr(service.repository, "list_user_notifications", raise_timeout)
    monkeypatch.setattr(service.repository, "list_recent_delivered_outbox", lambda *args, **kwargs: [])

    with TestClient(app) as client:
        response = client.get("/notifications/recent")

    app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {"success": True, "data": []}
