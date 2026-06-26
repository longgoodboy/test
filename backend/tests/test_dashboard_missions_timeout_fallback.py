from __future__ import annotations

from fastapi.testclient import TestClient
from psycopg.errors import QueryCanceled

from backend.core.security import get_current_user_id
from backend.dashboard import service as dashboard_service
from backend.main import create_app
from backend.missions import service as missions_service
from backend.database.store import AppStore


USER_ID = "00000000-0000-0000-0000-000000000321"


def build_memory_store(monkeypatch) -> AppStore:
    monkeypatch.setattr("backend.database.store.postgres_db", None)
    monkeypatch.setattr("backend.database.store.supabase", None)
    store = AppStore()
    store._users[USER_ID] = {
        "id": USER_ID,
        "email": "dashboard@example.com",
        "display_name": "Dashboard Learner",
        "avatar_url": "",
        "role": "student",
    }
    store.ensure_user_defaults(USER_ID)
    return store


def test_dashboard_returns_200_with_empty_missions_when_list_missions_times_out(monkeypatch) -> None:
    store = build_memory_store(monkeypatch)
    monkeypatch.setattr(dashboard_service, "store", store)
    monkeypatch.setattr(store, "list_missions", lambda *args, **kwargs: (_ for _ in ()).throw(QueryCanceled("statement timeout")))

    app = create_app()
    app.dependency_overrides[get_current_user_id] = lambda: USER_ID

    with TestClient(app) as client:
        response = client.get("/dashboard")

    app.dependency_overrides.clear()

    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["dailyQuests"] == []


def test_missions_returns_200_with_empty_data_when_ensure_rows_times_out(monkeypatch) -> None:
    store = build_memory_store(monkeypatch)
    monkeypatch.setattr(missions_service, "store", store)
    monkeypatch.setattr(store, "ensure_mission_rows", lambda *args, **kwargs: (_ for _ in ()).throw(QueryCanceled("statement timeout")))

    app = create_app()
    app.dependency_overrides[get_current_user_id] = lambda: USER_ID

    with TestClient(app) as client:
        response = client.get("/missions?type=daily")

    app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {"success": True, "data": []}
