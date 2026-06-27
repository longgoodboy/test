from backend.database import store as store_module
from backend.database.store import AppStore
from backend.users import service as users_service


USER_ID = "accuracy-profile-user"


def memory_store(monkeypatch) -> AppStore:
    monkeypatch.setattr(store_module, "postgres_db", None)
    monkeypatch.setattr(store_module, "supabase", None)
    return AppStore()


def seed_user(app_store: AppStore) -> None:
    app_store._users[USER_ID] = {
        "id": USER_ID,
        "email": "accuracy@example.com",
        "display_name": "Accuracy Learner",
        "avatar_url": "",
        "role": "student",
    }
    app_store.ensure_user_defaults(USER_ID)


def test_progress_summary_uses_real_attempt_question_counts(monkeypatch):
    app_store = memory_store(monkeypatch)
    seed_user(app_store)
    app_store.update_stats(USER_ID, {"total_quizzes": 1, "total_correct_answers": 8})
    app_store._attempts["attempt-1"] = {
        "id": "attempt-1",
        "user_id": USER_ID,
        "quiz_id": "quiz-1",
        "total_questions": 12,
        "correct_answers": 8,
    }

    summary = app_store.progress_summary(USER_ID)

    assert summary["accuracy"] == 67


def test_users_me_stats_uses_same_accuracy_source_as_progress(monkeypatch):
    app_store = memory_store(monkeypatch)
    seed_user(app_store)
    app_store.update_stats(USER_ID, {"total_quizzes": 1, "total_correct_answers": 8})
    app_store._attempts["attempt-1"] = {
        "id": "attempt-1",
        "user_id": USER_ID,
        "quiz_id": "quiz-1",
        "total_questions": 12,
        "correct_answers": 8,
    }
    monkeypatch.setattr(users_service, "store", app_store)

    payload = users_service.stats(USER_ID)

    assert payload["accuracy"] == 67
