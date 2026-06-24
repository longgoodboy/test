from backend.database.store import public_user, store


def stats(user_id: str) -> dict[str, object]:
    return {"id": user_id, **store.format_stats_for_ui(store.get_stats(user_id))}


def update_streak_settings(user_id: str, goal_days: int | None = None, auto_apply: bool | None = None) -> dict[str, object]:
    return {"id": user_id, **store.update_streak_settings(user_id, goal_days=goal_days, auto_apply=auto_apply)}


def purchase_streak_freeze(user_id: str) -> dict[str, object]:
    return {"id": user_id, **store.purchase_streak_freeze(user_id)}


def update_profile(user_id: str, patch: dict[str, object]) -> dict[str, object]:
    return public_user(store.update_profile(user_id, patch))

