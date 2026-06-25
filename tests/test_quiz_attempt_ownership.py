from fastapi import HTTPException
import pytest

from backend.database import store as store_module
from backend.database.store import AppStore, utc_now


def memory_store(monkeypatch) -> AppStore:
    monkeypatch.setattr(store_module, "postgres_db", None)
    monkeypatch.setattr(store_module, "supabase", None)
    return AppStore()


def test_quiz_attempt_can_only_be_read_by_owner(monkeypatch):
    app_store = memory_store(monkeypatch)
    owner = app_store.register_user("attempt-owner@example.com", "strong-password")
    other = app_store.register_user("attempt-other@example.com", "strong-password")
    attempt_id = "attempt-owner-only"

    app_store._attempts[attempt_id] = {
        "id": attempt_id,
        "user_id": owner["id"],
        "quiz_id": "quiz-1",
        "score": 1,
        "total_questions": 1,
        "correct_answers": 1,
        "earned_xp": 10,
        "earned_coins": 2,
        "percentage": 100,
        "created_at": utc_now(),
    }
    app_store._attempt_answers[attempt_id] = []

    payload = app_store.format_attempt(attempt_id, user_id=owner["id"])

    assert payload["attemptId"] == attempt_id
    assert payload["userId"] == owner["id"]

    with pytest.raises(HTTPException) as exc:
        app_store.format_attempt(attempt_id, user_id=other["id"])

    assert exc.value.status_code == 404
