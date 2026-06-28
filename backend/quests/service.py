from backend.database.store import store


def refresh_status(user_id: str, quest_scope: str) -> dict[str, object]:
    return store.quest_refresh_status(user_id, quest_scope)


def refresh_ai_quests(user_id: str, quest_scope: str) -> dict[str, object]:
    return store.refresh_ai_missions(user_id, quest_scope)


def record_progress_event(user_id: str, event_type: str, amount: int = 1) -> dict[str, object]:
    return store.record_quest_progress_event(user_id, event_type, amount)
