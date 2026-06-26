from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException

from backend.database.store import AppStore


@pytest.fixture
def memory_store(monkeypatch: pytest.MonkeyPatch) -> AppStore:
    monkeypatch.setattr("backend.database.store.postgres_db", None)
    monkeypatch.setattr("backend.database.store.supabase", None)
    return AppStore()


def seed_user(store: AppStore, *, updated_at: str | None = None) -> str:
    user_id = "00000000-0000-0000-0000-000000000123"
    store._users[user_id] = {
        "id": user_id,
        "email": "learner@example.com",
        "display_name": "Study Learner",
        "avatar_url": "",
        "role": "student",
        "display_name_updated_at": updated_at,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    return user_id


def test_first_display_name_change_succeeds_and_sets_timestamp(memory_store: AppStore) -> None:
    user_id = seed_user(memory_store)

    updated = memory_store.update_profile(user_id, {"displayName": "Khoa dep trai"})

    assert updated["display_name"] == "Khoa dep trai"
    assert updated["display_name_updated_at"] is not None


def test_second_display_name_change_within_cooldown_is_blocked(memory_store: AppStore) -> None:
    recent = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
    user_id = seed_user(memory_store, updated_at=recent)

    with pytest.raises(HTTPException) as error:
        memory_store.update_profile(user_id, {"displayName": "New Name"})

    assert error.value.status_code == 429
    assert error.value.detail["message"] == "Bạn chỉ có thể đổi tên 1 lần trong 7 ngày."
    assert error.value.detail["nextDisplayNameChangeAt"]
    assert error.value.detail["displayNameCooldownDaysRemaining"] >= 1


def test_avatar_upload_still_succeeds_during_display_name_cooldown(memory_store: AppStore) -> None:
    recent = (datetime.now(timezone.utc) - timedelta(days=3)).isoformat()
    user_id = seed_user(memory_store, updated_at=recent)

    updated = memory_store.update_profile(user_id, {"avatarUrl": "https://example.com/avatar.webp"})

    assert updated["avatar_url"] == "https://example.com/avatar.webp"
    assert updated["display_name_updated_at"] == recent


def test_same_display_name_does_not_reset_cooldown(memory_store: AppStore) -> None:
    recent = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    user_id = seed_user(memory_store, updated_at=recent)

    updated = memory_store.update_profile(user_id, {"displayName": "Study Learner"})

    assert updated["display_name"] == "Study Learner"
    assert updated["display_name_updated_at"] == recent
