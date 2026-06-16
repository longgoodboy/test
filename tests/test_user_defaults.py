from backend.database import store as store_module
from backend.database.store import AppStore


def test_registered_user_starts_without_demo_progress(monkeypatch):
    monkeypatch.setattr(store_module, "postgres_db", None)
    monkeypatch.setattr(store_module, "supabase", None)

    app_store = AppStore()
    user = app_store.register_user("new-user@example.com", "strong-password")
    stats = app_store.get_stats(user["id"])

    assert stats["level"] == 1
    assert stats["xp"] == 0
    assert stats["coins"] == 0
    assert stats["streak"] == 0
    assert stats["total_quizzes"] == 0
    assert stats["total_correct_answers"] == 0
    assert stats["total_study_minutes"] == 0
