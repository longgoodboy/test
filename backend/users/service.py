from backend.database.store import store


def stats(user_id: str) -> dict[str, object]:
    return {"id": user_id, **store.format_stats_for_ui(store.get_stats(user_id))}


def update_profile(user_id: str, patch: dict[str, object]) -> dict[str, object]:
    return public_user(store.update_profile(user_id, patch))

