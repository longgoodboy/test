from io import BytesIO

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend.core.security import get_current_user_id
from backend.database import store as store_module
from backend.database.store import AppStore, public_user
from backend.main import app
from backend.users import service as users_service


def memory_store(monkeypatch) -> AppStore:
    monkeypatch.setattr(store_module, "postgres_db", None)
    monkeypatch.setattr(store_module, "supabase", None)
    return AppStore()


def test_update_profile_persists_display_name_and_avatar_url(monkeypatch):
    app_store = memory_store(monkeypatch)
    user = app_store.register_user("profile@example.com", "strong-password")

    updated = app_store.update_profile(user["id"], {"displayName": "Minh Khoa", "avatarUrl": "http://localhost:8000/media/avatar.png"})
    payload = public_user(updated)

    assert updated["display_name"] == "Minh Khoa"
    assert updated["avatar_url"] == "http://localhost:8000/media/avatar.png"
    assert payload["name"] == "Minh Khoa"
    assert payload["avatar"] == "MK"
    assert payload["avatarUrl"] == "http://localhost:8000/media/avatar.png"
    assert payload["canChangeDisplayName"] is False
    assert payload["nextDisplayNameChangeAt"]


def test_second_display_name_change_is_blocked_within_seven_days(monkeypatch):
    app_store = memory_store(monkeypatch)
    user = app_store.register_user("cooldown@example.com", "strong-password")

    app_store.update_profile(user["id"], {"displayName": "First Name"})

    with pytest.raises(HTTPException) as error:
        app_store.update_profile(user["id"], {"displayName": "Second Name"})

    assert error.value.status_code == 429
    assert error.value.detail["message"] == "Bạn chỉ có thể đổi tên 1 lần trong 7 ngày."
    assert error.value.detail["nextDisplayNameChangeAt"]


def test_avatar_url_can_still_change_while_display_name_is_on_cooldown(monkeypatch):
    app_store = memory_store(monkeypatch)
    user = app_store.register_user("avatar@example.com", "strong-password")

    app_store.update_profile(user["id"], {"displayName": "Avatar User"})
    updated = app_store.update_profile(user["id"], {"avatarUrl": "http://localhost:8000/media/avatar-2.png"})

    assert updated["display_name"] == "Avatar User"
    assert updated["avatar_url"] == "http://localhost:8000/media/avatar-2.png"


def test_update_profile_postgres_skips_missing_avatar_column(monkeypatch):
    recorded: dict[str, object] = {}

    class FakePostgres:
        def execute_returning(self, query: str, params: tuple[object, ...] = ()):
            recorded["query"] = query
            recorded["params"] = params
            return {
                "id": "user-1",
                "email": "pg@example.com",
                "role": "student",
                "display_name": "Pg User",
                "avatar_url": "http://localhost:8000/media/avatar.png",
            }

    monkeypatch.setattr(store_module, "postgres_db", FakePostgres())
    monkeypatch.setattr(store_module, "supabase", None)
    app_store = AppStore()
    monkeypatch.setattr(
        app_store,
        "get_user",
        lambda _user_id: {
            "id": "user-1",
            "email": "pg@example.com",
            "role": "student",
            "display_name": "Pg User",
            "avatar_url": "",
        },
    )
    monkeypatch.setattr(app_store, "postgres_column_exists", lambda table, column: column in {"avatar_url"})

    updated = app_store.update_profile("user-1", {"avatarUrl": "http://localhost:8000/media/avatar.png"})

    assert "avatar = coalesce" not in str(recorded["query"])
    assert "avatar_url = coalesce" in str(recorded["query"])
    assert updated["avatar_url"] == "http://localhost:8000/media/avatar.png"


def test_upload_avatar_returns_public_user_with_avatar_url(monkeypatch):
    app_store = memory_store(monkeypatch)
    user = app_store.register_user("upload@example.com", "strong-password")

    monkeypatch.setattr(users_service, "store", app_store)
    monkeypatch.setattr(users_service, "upload_user_avatar", lambda *_args, **_kwargs: "http://localhost:8000/media/test.png")

    payload = users_service.upload_avatar(user["id"], b"image-bytes", "image/png")

    assert payload["avatarUrl"] == "http://localhost:8000/media/test.png"
    assert payload["avatar_url"] == "http://localhost:8000/media/test.png"


def test_upload_avatar_endpoint_returns_200(monkeypatch):
    app_store = memory_store(monkeypatch)
    user = app_store.register_user("endpoint@example.com", "strong-password")

    monkeypatch.setattr(users_service, "store", app_store)
    monkeypatch.setattr(users_service, "upload_user_avatar", lambda *_args, **_kwargs: "http://localhost:8000/media/endpoint.png")
    app.dependency_overrides[get_current_user_id] = lambda: user["id"]

    try:
        client = TestClient(app)
        response = client.post("/users/me/avatar", files={"file": ("avatar.png", BytesIO(b"png-bytes"), "image/png")})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["data"]["avatarUrl"] == "http://localhost:8000/media/endpoint.png"
