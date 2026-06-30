from __future__ import annotations

from datetime import datetime, timezone
import json
import re
from typing import Any
from urllib.parse import urljoin
from urllib.request import Request, urlopen

from backend.core.config import settings

MISTRAL_CHAT_COMPLETIONS_PATH = "/v1/chat/completions"
REQUEST_TIMEOUT_SECONDS = 1.0
USER_AGENT = "BuddyStudy/1.0"
MOJIBAKE_PATTERNS = ("\u00c3", "\u00c2", "\u00e2\u20ac\u2122", "\u00e2\u20ac\u0153", "\u00e2\u20ac", "\u00c2\u00b7")

ALLOWED_QUEST_TYPES = {
    "COMPLETE_QUIZ",
    "COMPLETE_MINI_QUIZ",
    "READ_NEWS",
    "SAVE_VOCAB",
    "INTERACT_BUDDY",
    "COMPLETE_BUDDY_COMBO",
    "MAINTAIN_STREAK",
}
TRACKABLE_QUEST_TYPES = (
    "COMPLETE_QUIZ",
    "READ_NEWS",
    "INTERACT_BUDDY",
    "MAINTAIN_STREAK",
)
ALLOWED_DIFFICULTIES = {"easy", "medium", "stretch"}
ADAPTIVE_ALLOWED_MODES = {"vocabulary", "reading", "listening"}


def normalize_scope(scope: str) -> str:
    return "weekly" if str(scope).lower().strip() == "weekly" else "daily"


def mission_count_for_scope(scope: str) -> int:
    return 3 if normalize_scope(scope) == "daily" else 4


def _scope_minutes(scope: str) -> str:
    return "5-15 minutes" if normalize_scope(scope) == "daily" else "10-20 minutes"


def _max_reward(scope: str, difficulty: str) -> tuple[int, int]:
    normalized_scope = normalize_scope(scope)
    difficulty_rank = {"easy": 0, "medium": 1, "stretch": 2}.get(difficulty, 0)
    if normalized_scope == "daily":
        return (30 + difficulty_rank * 10, 8 + difficulty_rank * 2)
    return (70 + difficulty_rank * 20, 18 + difficulty_rank * 4)


def _safe_int(value: Any, default: int = 0) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _normalize_mistral_content(content: Any) -> str:
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text") or ""))
            elif isinstance(item, str):
                parts.append(item)
        return "\n".join(part for part in parts if part).strip()
    return ""


def _contains_mojibake(value: str | None) -> bool:
    if not value:
        return False
    return any(pattern in value for pattern in MOJIBAKE_PATTERNS)


def _quest_target_bounds(scope: str, quest_type: str) -> tuple[int, int]:
    normalized_scope = normalize_scope(scope)
    if quest_type == "COMPLETE_QUIZ":
        return (1, 2) if normalized_scope == "daily" else (3, 6)
    if quest_type == "READ_NEWS":
        return (1, 2) if normalized_scope == "daily" else (2, 4)
    if quest_type == "INTERACT_BUDDY":
        return (2, 4) if normalized_scope == "daily" else (4, 8)
    if quest_type == "MAINTAIN_STREAK":
        return (1, 1) if normalized_scope == "daily" else (2, 4)
    if quest_type == "COMPLETE_MINI_QUIZ":
        return (1, 3) if normalized_scope == "daily" else (3, 5)
    if quest_type == "SAVE_VOCAB":
        return (2, 4) if normalized_scope == "daily" else (5, 8)
    if quest_type == "COMPLETE_BUDDY_COMBO":
        return (1, 2) if normalized_scope == "daily" else (2, 3)
    return (1, 2)


def validate_generated_quests(payload: Any, scope: str) -> list[dict[str, Any]]:
    if not isinstance(payload, dict):
        raise ValueError("Quest payload must be a JSON object.")
    quests = payload.get("quests")
    if not isinstance(quests, list):
        raise ValueError("Quest payload must contain a quests array.")

    normalized_scope = normalize_scope(scope)
    dedupe_keys: set[tuple[str, str, int]] = set()
    validated: list[dict[str, Any]] = []
    for raw in quests[: mission_count_for_scope(normalized_scope) + 2]:
        if not isinstance(raw, dict):
            continue
        quest_type = str(raw.get("type") or "").strip().upper()
        title = str(raw.get("title") or "").strip()
        description = str(raw.get("description") or "").strip()
        difficulty = str(raw.get("difficulty") or "easy").strip().lower()
        reason = str(raw.get("reason") or "").strip()
        buddy_reward = str(raw.get("buddy_reward") or "").strip()
        target_count = _safe_int(raw.get("target_count"), 0)
        reward_xp = _safe_int(raw.get("reward_xp"), 0)
        reward_coin = _safe_int(raw.get("reward_coin"), 0)

        if not title or not description or not reason:
            continue
        if _contains_mojibake(title) or _contains_mojibake(description) or _contains_mojibake(reason) or _contains_mojibake(buddy_reward):
            continue
        if quest_type not in TRACKABLE_QUEST_TYPES:
            continue
        if difficulty not in ALLOWED_DIFFICULTIES:
            continue
        min_target, max_target = _quest_target_bounds(normalized_scope, quest_type)
        if target_count < min_target or target_count > max_target:
            continue
        max_xp, max_coin = _max_reward(normalized_scope, difficulty)
        if reward_xp <= 0 or reward_xp > max_xp or reward_coin < 0 or reward_coin > max_coin:
            continue

        dedupe_key = (quest_type, title.lower(), target_count)
        if dedupe_key in dedupe_keys:
            continue
        dedupe_keys.add(dedupe_key)
        validated.append(
            {
                "title": title,
                "description": description,
                "type": quest_type,
                "target_count": target_count,
                "difficulty": difficulty,
                "reward_xp": reward_xp,
                "reward_coin": reward_coin,
                "buddy_reward": buddy_reward,
                "reason": reason,
            }
        )

    if len(validated) < 3:
        raise ValueError("Not enough valid quests were generated.")
    return validated[: mission_count_for_scope(normalized_scope)]


def _fallback_daily_quests(context: dict[str, Any]) -> list[dict[str, Any]]:
    weak_skills = context.get("weak_skills") or []
    primary_weakness = weak_skills[0] if weak_skills else "Reading"
    streak = _safe_int(context.get("streak"), 0)
    return [
        {
            "title": "Ho\u00e0n th\u00e0nh 1 quiz t\u1eadp trung",
            "description": "L\u00e0m 1 quiz ng\u1eafn \u0111\u1ec3 gi\u1eef nh\u1ecbp h\u1ecdc h\u00f4m nay.",
            "type": "COMPLETE_QUIZ",
            "target_count": 1,
            "difficulty": "easy",
            "reward_xp": 22,
            "reward_coin": 4,
            "buddy_reward": "smile",
            "reason": f"V\u00ec b\u1ea1n \u0111ang c\u1ea7n c\u1ee7ng c\u1ed1 {primary_weakness}.",
        },
        {
            "title": "\u0110\u1ecdc 1 b\u1ea3n tin ng\u1eafn",
            "description": "M\u1edf 1 b\u00e0i Newsfeed v\u00e0 ho\u00e0n th\u00e0nh m\u1ed9t l\u01b0\u1ee3t Break Quest ng\u1eafn.",
            "type": "READ_NEWS",
            "target_count": 1,
            "difficulty": "easy",
            "reward_xp": 18,
            "reward_coin": 3,
            "buddy_reward": "focus",
            "reason": f"V\u00ec b\u1ea1n \u0111ang y\u1ebfu {primary_weakness}.",
        },
        {
            "title": "Gi\u1eef streak h\u00f4m nay",
            "description": "Ho\u00e0n th\u00e0nh \u00edt nh\u1ea5t m\u1ed9t ho\u1ea1t \u0111\u1ed9ng h\u1ecdc \u0111\u1ec3 ti\u1ebfp t\u1ee5c streak.",
            "type": "MAINTAIN_STREAK",
            "target_count": 1,
            "difficulty": "medium" if streak >= 3 else "easy",
            "reward_xp": 24,
            "reward_coin": 5,
            "buddy_reward": "cheer",
            "reason": "V\u00ec nh\u1ecbp h\u1ecdc \u0111\u1ec1u s\u1ebd gi\u00fap ti\u1ebfn b\u1ed9 \u1ed5n \u0111\u1ecbnh h\u01a1n.",
        },
    ]


def _fallback_weekly_quests(context: dict[str, Any]) -> list[dict[str, Any]]:
    weak_skills = context.get("weak_skills") or []
    primary_weakness = weak_skills[0] if weak_skills else "Reading"
    streak = _safe_int(context.get("streak"), 0)
    return [
        {
            "title": "Ho\u00e0n th\u00e0nh 3 quiz trong tu\u1ea7n",
            "description": "Gi\u1eef nh\u1ecbp \u00f4n t\u1eadp \u0111\u1ec1u v\u1edbi 3 quiz ng\u1eafn trong tu\u1ea7n n\u00e0y.",
            "type": "COMPLETE_QUIZ",
            "target_count": 3,
            "difficulty": "medium",
            "reward_xp": 52,
            "reward_coin": 10,
            "buddy_reward": "confetti",
            "reason": f"V\u00ec b\u1ea1n c\u1ea7n th\u00eam l\u1ea7n luy\u1ec7n cho {primary_weakness}.",
        },
        {
            "title": "\u0110\u1ecdc 2 b\u1ea3n tin h\u1ecdc t\u1eadp",
            "description": "M\u1edf 2 b\u00e0i Newsfeed trong tu\u1ea7n \u0111\u1ec3 t\u0103ng ph\u1ea3n x\u1ea1 \u0111\u1ecdc hi\u1ec3u.",
            "type": "READ_NEWS",
            "target_count": 2,
            "difficulty": "medium",
            "reward_xp": 42,
            "reward_coin": 8,
            "buddy_reward": "focus",
            "reason": "V\u00ec k\u1ef9 n\u0103ng \u0111\u1ecdc \u0111\u1ec1u \u0111\u1eb7n s\u1ebd gi\u00fap b\u1ea1n t\u0103ng t\u1ed1c l\u00e2u d\u00e0i.",
        },
        {
            "title": "T\u01b0\u01a1ng t\u00e1c Buddy 4 l\u1ea7n",
            "description": "Gh\u00e9 Buddy Room v\u00e0 t\u01b0\u01a1ng t\u00e1c v\u1edbi Buddy 4 l\u1ea7n trong tu\u1ea7n.",
            "type": "INTERACT_BUDDY",
            "target_count": 4,
            "difficulty": "easy",
            "reward_xp": 34,
            "reward_coin": 6,
            "buddy_reward": "wave",
            "reason": "V\u00ec th\u00f3i quen quay l\u1ea1i app th\u01b0\u1eddng xuy\u00ean gi\u00fap duy tr\u00ec \u0111\u00e0 h\u1ecdc.",
        },
        {
            "title": "Gi\u1eef streak th\u00eam 2 ng\u00e0y",
            "description": "Duy tr\u00ec ho\u1ea1t \u0111\u1ed9ng h\u1ecdc \u0111\u1ec3 streak t\u0103ng th\u00eam \u00edt nh\u1ea5t 2 ng\u00e0y trong tu\u1ea7n.",
            "type": "MAINTAIN_STREAK",
            "target_count": 2 if streak > 0 else 1,
            "difficulty": "stretch" if streak >= 5 else "medium",
            "reward_xp": 58,
            "reward_coin": 12,
            "buddy_reward": "cheer",
            "reason": "V\u00ec streak \u1ed5n \u0111\u1ecbnh \u0111ang l\u00e0 ch\u1ec9 b\u00e1o t\u1ed1t nh\u1ea5t cho ti\u1ebfn b\u1ed9 b\u1ec1n v\u1eefng.",
        },
    ]


def build_fallback_quests(scope: str, context: dict[str, Any]) -> list[dict[str, Any]]:
    normalized_scope = normalize_scope(scope)
    quests = _fallback_daily_quests(context) if normalized_scope == "daily" else _fallback_weekly_quests(context)
    return quests[: mission_count_for_scope(normalized_scope)]


def _topic_available_for_mode(topic: dict[str, Any], mode: str) -> bool:
    available_modes = topic.get("availableModes") or topic.get("available_modes") or []
    return mode in {str(item).strip().lower() for item in available_modes}


def _adaptive_mode_from_history(context: dict[str, Any]) -> str:
    topics = [topic for topic in (context.get("topics") or []) if isinstance(topic, dict)]
    available_modes = {
        mode
        for mode in ADAPTIVE_ALLOWED_MODES
        if any(_topic_available_for_mode(topic, mode) for topic in topics)
    }
    if context.get("vocabularyAvailable"):
        available_modes.add("vocabulary")
    available_modes = available_modes or ADAPTIVE_ALLOWED_MODES

    recent = context.get("recentResults") or []
    if isinstance(recent, list) and recent:
        recent_modes = [str(item.get("mode") or "").strip().lower() for item in recent if isinstance(item, dict)]
        for mode in ("listening", "reading", "vocabulary"):
            if mode not in recent_modes and mode in available_modes:
                return mode

    skills = context.get("skills") or []
    weakest_mode = ""
    weakest_score = 10_000.0
    skill_to_mode = {"vocabulary": "vocabulary", "reading": "reading", "listening": "listening"}
    for skill in skills:
        if not isinstance(skill, dict):
            continue
        mode = skill_to_mode.get(str(skill.get("skill") or "").strip().lower())
        if not mode:
            continue
        total_answers = _safe_int(skill.get("totalAnswers"), _safe_int(skill.get("total_answers"), 0))
        accuracy = float(skill.get("accuracy") or 0)
        score = accuracy + min(total_answers, 30) * 0.8
        if score < weakest_score:
            weakest_mode = mode
            weakest_score = score
    if weakest_mode and weakest_mode in available_modes:
        return weakest_mode

    return random_choice(sorted(available_modes))


def random_choice(items: tuple[str, ...] | list[str]) -> str:
    if not items:
        return "vocabulary"
    index = datetime.now(timezone.utc).microsecond % len(items)
    return items[index]


def build_fallback_adaptive_quiz_plan(context: dict[str, Any]) -> dict[str, Any]:
    topics = [topic for topic in (context.get("topics") or []) if isinstance(topic, dict)]
    mode = _adaptive_mode_from_history(context)
    candidates = [topic for topic in topics if _topic_available_for_mode(topic, mode)]
    topic = candidates[datetime.now(timezone.utc).microsecond % len(candidates)] if candidates else None
    topic_id = str(topic.get("id")) if topic and topic.get("id") else None
    if topic:
        topic_name = str(topic.get("name") or topic.get("slug") or "Mixed practice")
    else:
        topic_name = "Vocabulary Mix" if mode == "vocabulary" else "Mixed practice"
    return {
        "mode": mode,
        "topicId": topic_id,
        "topicName": topic_name,
        "reason": f"Buddy Path picked {mode} with {topic_name} to keep your practice balanced.",
        "nodeTitle": topic_name,
    }


def validate_adaptive_quiz_plan(payload: Any, context: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise ValueError("Adaptive plan must be a JSON object.")

    mode = str(payload.get("mode") or "").strip().lower()
    if mode not in ADAPTIVE_ALLOWED_MODES:
        raise ValueError("Unsupported adaptive mode.")

    topics = [topic for topic in (context.get("topics") or []) if isinstance(topic, dict)]
    topics_by_id = {str(topic.get("id")): topic for topic in topics if topic.get("id")}
    topic_id = str(payload.get("topicId") or "").strip() or None
    mode_topics = [topic for topic in topics if _topic_available_for_mode(topic, mode)]
    allow_mixed_vocabulary = mode == "vocabulary" and context.get("vocabularyAvailable")
    if mode_topics and not topic_id and not allow_mixed_vocabulary:
        raise ValueError("Adaptive topic is required when matching topics exist.")
    if topic_id and topic_id not in topics_by_id:
        raise ValueError("Unknown adaptive topic.")
    if topic_id and not _topic_available_for_mode(topics_by_id[topic_id], mode):
        raise ValueError("Topic does not support selected mode.")

    topic = topics_by_id.get(topic_id or "")
    reason = str(payload.get("reason") or "").strip()
    node_title = str(payload.get("nodeTitle") or "").strip()
    topic_name = str(
        (topic or {}).get("name")
        or payload.get("topicName")
        or ("Vocabulary Mix" if mode == "vocabulary" else "Mixed practice")
    )
    if not reason:
        reason = f"Buddy Path selected {mode} from your recent learning signal."
    return {
        "mode": mode,
        "topicId": topic_id,
        "topicName": topic_name,
        "reason": reason,
        "nodeTitle": node_title or str((topic or {}).get("name") or topic_name or "Personalized practice"),
    }


def _build_adaptive_quiz_plan_prompt(context: dict[str, Any]) -> list[dict[str, str]]:
    return [
        {
            "role": "system",
            "content": (
                "You choose the next personalized quiz step for an English learning app. "
                "Return JSON only. Choose exactly one mode from vocabulary, reading, listening and one topicId from the provided topics. "
                "Only choose a topic whose availableModes contains the chosen mode. "
                "For vocabulary, topicId may be null when context.vocabularyAvailable is true; this means mixed vocabulary practice. "
                "The CEFR mix is controlled by a deterministic rule engine, so do not change CEFR. "
                "Keep the reason concise and student-friendly."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
                    "context": context,
                    "schema": {
                        "mode": "vocabulary|reading|listening",
                        "topicId": "one provided topic id or null",
                        "topicName": "string",
                        "nodeTitle": "short title",
                        "reason": "short explanation",
                    },
                },
                ensure_ascii=False,
            ),
        },
    ]


def generate_adaptive_quiz_plan(context: dict[str, Any]) -> tuple[dict[str, Any], str]:
    fallback = build_fallback_adaptive_quiz_plan(context)
    if not settings.mistral_api_key:
        return fallback, "fallback"

    endpoint = urljoin(settings.mistral_api_base.rstrip("/") + "/", MISTRAL_CHAT_COMPLETIONS_PATH.lstrip("/"))
    payload = {
        "model": settings.mistral_model,
        "messages": _build_adaptive_quiz_plan_prompt(context),
        "temperature": 0.35,
        "response_format": {"type": "json_object"},
    }
    request = Request(
        endpoint,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.mistral_api_key}",
            "Content-Type": "application/json; charset=utf-8",
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            raw_payload = json.loads(response.read().decode("utf-8", errors="strict"))
        choices = raw_payload.get("choices") or []
        if not choices:
            raise ValueError("LLM returned no choices.")
        message = choices[0].get("message") or {}
        content = _normalize_mistral_content(message.get("content"))
        if not content:
            raise ValueError("LLM returned empty content.")
        content = re.sub(r"^```json\s*|\s*```$", "", content.strip(), flags=re.IGNORECASE)
        return validate_adaptive_quiz_plan(json.loads(content), context), "llm"
    except Exception:
        return fallback, "fallback"


def _build_llm_prompt(scope: str, context: dict[str, Any]) -> list[dict[str, str]]:
    normalized_scope = normalize_scope(scope)
    return [
        {
            "role": "system",
            "content": (
                "You generate personalized learning quests for an English study app. "
                "Return JSON only with a top-level quests array. "
                "Each quest must contain title, description, type, target_count, difficulty, reward_xp, reward_coin, buddy_reward, reason. "
                "Allowed types: COMPLETE_QUIZ, COMPLETE_MINI_QUIZ, READ_NEWS, SAVE_VOCAB, INTERACT_BUDDY, COMPLETE_BUDDY_COMBO, MAINTAIN_STREAK. "
                "Do not create vague tasks. "
                "Do not return mojibake or broken UTF-8 text. "
                f"Generate exactly {mission_count_for_scope(normalized_scope)} quests for {normalized_scope} scope. "
                f"{'Daily quests must be finishable in 5-15 minutes.' if normalized_scope == 'daily' else 'Weekly quests should be slightly more ambitious but still realistic.'} "
                "Avoid duplicates with active or recently completed quests."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "scope": normalized_scope,
                    "session_generated_at_utc": datetime.now(timezone.utc).isoformat(),
                    "duration_target": _scope_minutes(normalized_scope),
                    "context": context,
                    "schema": {
                        "quests": [
                            {
                                "title": "string",
                                "description": "string",
                                "type": "COMPLETE_QUIZ",
                                "target_count": 1,
                                "difficulty": "easy|medium|stretch",
                                "reward_xp": 20,
                                "reward_coin": 5,
                                "buddy_reward": "string",
                                "reason": "string",
                            }
                        ]
                    },
                },
                ensure_ascii=False,
            ),
        },
    ]


def generate_ai_quests(scope: str, context: dict[str, Any]) -> tuple[list[dict[str, Any]], str]:
    normalized_scope = normalize_scope(scope)
    if not settings.mistral_api_key:
        return build_fallback_quests(normalized_scope, context), "fallback"

    endpoint = urljoin(settings.mistral_api_base.rstrip("/") + "/", MISTRAL_CHAT_COMPLETIONS_PATH.lstrip("/"))
    payload = {
        "model": settings.mistral_model,
        "messages": _build_llm_prompt(normalized_scope, context),
        "temperature": 0.55,
        "response_format": {"type": "json_object"},
    }
    request = Request(
        endpoint,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.mistral_api_key}",
            "Content-Type": "application/json; charset=utf-8",
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            raw_payload = json.loads(response.read().decode("utf-8", errors="strict"))
        choices = raw_payload.get("choices") or []
        if not choices:
            raise ValueError("LLM returned no choices.")
        message = choices[0].get("message") or {}
        content = _normalize_mistral_content(message.get("content"))
        if not content:
            raise ValueError("LLM returned empty content.")
        content = re.sub(r"^```json\s*|\s*```$", "", content.strip(), flags=re.IGNORECASE)
        validated = validate_generated_quests(json.loads(content), normalized_scope)
        return validated, "llm"
    except Exception:
        return build_fallback_quests(normalized_scope, context), "fallback"
