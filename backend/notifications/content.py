from __future__ import annotations

from typing import Any


def normalize_notification_language(language: str | None) -> str:
    return "en" if str(language or "").strip().lower().startswith("en") else "vi"


def build_study_reminder_content(language: str | None) -> dict[str, str]:
    normalized_language = normalize_notification_language(language)
    if normalized_language == "en":
        return {
            "body": "Buddy is waiting for you. Start a short focus session now!",
            "title": "It's study time! \U0001f4da",
        }
    return {
        "body": "Buddy \u0111ang ch\u1edd b\u1ea1n. B\u1eaft \u0111\u1ea7u m\u1ed9t phi\u00ean t\u1eadp trung ng\u1eafn nh\u00e9!",
        "title": "\u0110\u1ebfn gi\u1edd h\u1ecdc r\u1ed3i! \U0001f4da",
    }


def build_shop_unlock_content(
    *,
    item_name: str,
    item_kind: str,
    cost: int,
    language: str | None,
) -> dict[str, str]:
    normalized_language = normalize_notification_language(language)
    item_kind_label = _item_kind_label(item_kind, normalized_language)
    if normalized_language == "en":
        return {
            "body": f"You unlocked the {item_kind_label} {item_name} for {cost} coins.",
            "title": f"You unlocked {item_name}!",
        }
    return {
        "body": f"Bạn vừa mở khóa {item_kind_label} {item_name} thành công với {cost} xu.",
        "title": f"Chúc mừng bạn đã mở khóa {item_name}!",
    }


def _item_kind_label(item_kind: str, language: str) -> str:
    labels: dict[str, dict[str, str]] = {
        "background": {
            "en": "background",
            "vi": "background",
        },
        "buddy": {
            "en": "Buddy",
            "vi": "Buddy",
        },
        "model": {
            "en": "model",
            "vi": "model",
        },
    }
    return labels.get(item_kind, {}).get(language, item_kind)


def detect_preferred_notification_language(reminders: list[dict[str, Any]]) -> str:
    for reminder in reminders:
        language = reminder.get("language")
        if language:
            return normalize_notification_language(str(language))
    return "vi"
