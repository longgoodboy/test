import pytest
from fastapi import HTTPException

from backend.database import store as store_module
from backend.database.store import AppStore


def memory_store(monkeypatch) -> AppStore:
    monkeypatch.setattr(store_module, "postgres_db", None)
    monkeypatch.setattr(store_module, "supabase", None)
    return AppStore()


def test_achievement_payload_exposes_i18n_keys_and_progress(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "achievement-i18n-user"
    app_store.update_stats(user_id, {"total_quizzes": 1})

    achievements = app_store.list_achievements(user_id)
    starter = next(item for item in achievements if item["id"] == "starter")

    assert starter["titleKey"] == "rewardsAchievements.starter.title"
    assert starter["descriptionKey"] == "rewardsAchievements.starter.description"
    assert starter["type"] == "badge"
    assert starter["progress"] == 1
    assert starter["target"] == 1
    assert starter["unlocked"] is True


def test_level_and_xp_achievements_unlock_from_real_stats(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "achievement-level-xp-user"
    app_store.update_stats(user_id, {"xp": 600})

    achievements = app_store.list_achievements(user_id)

    xp_builder = next(item for item in achievements if item["id"] == "xp-500")
    level_three = next(item for item in achievements if item["id"] == "level-3")

    assert xp_builder["unlocked"] is True
    assert xp_builder["progress"] == 500
    assert level_three["unlocked"] is True
    assert level_three["progress"] == 3


def test_quiz_mission_progress_updates_and_respects_daily_scope(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "mission-progress-user"

    app_store.ensure_mission_rows(user_id)
    today_rows = [row for row in app_store._mission_rows(user_id) if row["mission_id"] == "daily-quiz-1"]
    assert len(today_rows) == 1

    app_store.increment_missions(user_id, "quiz_completed", 1)
    missions = app_store.list_missions(user_id, "daily")
    daily_quiz = next(item for item in missions if item["id"] == "daily-quiz-1")

    assert daily_quiz["progress"] == 1
    assert daily_quiz["completed"] is True


def test_streak_mission_syncs_from_stats(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "mission-streak-user"
    app_store.update_stats(user_id, {"streak": 5})

    missions = app_store.list_missions(user_id, "weekly")
    streak_mission = next(item for item in missions if item["id"] == "weekly-streak-5")

    assert streak_mission["progress"] == 5
    assert streak_mission["completed"] is True


def test_achievement_reward_can_only_be_claimed_once(monkeypatch):
    app_store = memory_store(monkeypatch)
    user_id = "achievement-claim-user"
    app_store.update_stats(user_id, {"total_quizzes": 1})

    claimed = app_store.claim_achievement(user_id, "starter")
    stats = app_store.get_stats(user_id)

    assert claimed["isClaimed"] is True
    assert stats["xp"] == 20
    assert stats["coins"] == 5

    with pytest.raises(HTTPException) as error:
        app_store.claim_achievement(user_id, "starter")

    assert error.value.status_code == 409
    assert app_store.get_stats(user_id)["xp"] == 20
    assert app_store.get_stats(user_id)["coins"] == 5
