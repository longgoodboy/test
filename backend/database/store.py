from __future__ import annotations

from copy import deepcopy
from datetime import date, datetime, timedelta, timezone
import json
import logging
import random
import re
from threading import Thread
from time import monotonic
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, status
import jwt
from psycopg.errors import UndefinedTable

from backend.core.config import settings
from backend.core.security import hash_password, verify_password
from backend.database.connection import postgres_db, supabase
from backend.database.seed_data import (
    ACHIEVEMENTS,
    BUDDIES,
    COMPANION_MODELS,
    MISSIONS,
    NEW_USER_STATS,
    QUIZZES,
    ROOM_BACKGROUNDS,
)
from backend.database.vocabulary_examples import (
    build_vocabulary_example,
    infer_vocabulary_part_of_speech,
    is_low_quality_vocabulary_example,
    is_placeholder_vocabulary_example,
)
from backend.quests.generator import build_fallback_quests, generate_adaptive_quiz_plan, generate_ai_quests

STREAK_DAILY_COIN_REWARD = 15
STREAK_FREEZE_MAX = 2
STREAK_GOAL_OPTIONS = {3, 7, 14, 30}
DISPLAY_NAME_CHANGE_COOLDOWN = timedelta(days=7)
logger = logging.getLogger(__name__)

CEFR_LEVELS = ("A1", "A2", "B1", "B2")
CEFR_ELO_DIFFICULTY = {"A1": 500.0, "A2": 650.0, "B1": 900.0, "B2": 1200.0}
ADAPTIVE_QUIZ_DEFAULT_COUNT = 10
ADAPTIVE_PROBE_RATIOS = (0.0, 0.3, 0.6, 1.0)
ADAPTIVE_PATH_GLOBAL_MODE = "buddy_path"
ADAPTIVE_ALLOWED_MODES = ("vocabulary", "reading", "listening")


def streak_freeze_cost(purchase_count: int) -> int:
    return min(1000, 200 * (max(0, purchase_count) + 1))
PROGRESS_SUMMARY_CACHE_TTL_SECONDS = 20
FAST_RESPONSE_CACHE_TTL_SECONDS = 60
DASHBOARD_CACHE_TTL_SECONDS = 60

MISSION_DEFINITIONS: list[dict[str, Any]] = [
    {"id": "daily-quiz-1", "type": "daily", "target_type": "quiz_completed", "target_value": 1, "title": "Daily quiz", "description": "Complete one quiz today.", "reward_xp": 20, "reward_coins": 5},
    {"id": "daily-quiz-2", "type": "daily", "target_type": "quiz_completed", "target_value": 2, "title": "Double quiz day", "description": "Finish two quizzes in the same day.", "reward_xp": 35, "reward_coins": 8},
    {"id": "weekly-quiz-3", "type": "weekly", "target_type": "quiz_completed", "target_value": 3, "title": "Weekly warm-up", "description": "Complete three quizzes this week.", "reward_xp": 60, "reward_coins": 12},
    {"id": "weekly-quiz-5", "type": "weekly", "target_type": "quiz_completed", "target_value": 5, "title": "Weekly momentum", "description": "Finish five quizzes this week.", "reward_xp": 90, "reward_coins": 20},
    {"id": "weekly-streak-3", "type": "weekly", "target_type": "login_streak", "target_value": 3, "title": "Back on track", "description": "Keep a three-day learning streak.", "reward_xp": 45, "reward_coins": 10},
    {"id": "weekly-streak-5", "type": "weekly", "target_type": "login_streak", "target_value": 5, "title": "Steady learner", "description": "Reach a five-day learning streak.", "reward_xp": 80, "reward_coins": 18},
    {"id": "achievement-first", "type": "achievement", "target_type": "quiz_completed", "target_value": 1, "title": "First quiz", "description": "Complete your first quiz.", "reward_xp": 30, "reward_coins": 5},
]

AI_MISSION_IDS = {
    "daily_focus": "ai-daily-focus",
    "daily_momentum": "ai-daily-momentum",
    "weekly_consistency": "ai-weekly-consistency",
}
QUEST_REFRESH_COSTS = {1: 0, 2: 5, 3: 10}
QUEST_EVENT_TO_TARGET_TYPE = {
    "COMPLETE_QUIZ": "quiz_completed",
    "COMPLETE_MINI_QUIZ": "quiz_completed",
    "READ_NEWS": "news_read",
    "SAVE_VOCAB": "saved_vocab",
    "INTERACT_BUDDY": "buddy_interaction",
    "COMPLETE_BUDDY_COMBO": "buddy_combo_completed",
    "MAINTAIN_STREAK": "login_streak",
}
TARGET_TYPE_TO_EVENT = {value: key for key, value in QUEST_EVENT_TO_TARGET_TYPE.items()}

ACHIEVEMENT_DEFINITIONS: list[dict[str, Any]] = [
    {"id": "starter", "title": "Starter Scholar", "description": "Complete your first quiz.", "icon": "Medal", "condition_type": "quiz_completed", "condition_value": 1, "reward_xp": 20, "reward_coins": 5},
    {"id": "quiz-spark-3", "title": "Quiz Spark", "description": "Complete 3 quizzes.", "icon": "BadgeCheck", "condition_type": "quiz_completed", "condition_value": 3, "reward_xp": 25, "reward_coins": 6},
    {"id": "grammar", "title": "Grammar Explorer", "description": "Complete 5 quizzes.", "icon": "BookOpenCheck", "condition_type": "quiz_completed", "condition_value": 5, "reward_xp": 60, "reward_coins": 15},
    {"id": "quiz-runner-10", "title": "Quiz Runner", "description": "Complete 10 quizzes.", "icon": "Rocket", "condition_type": "quiz_completed", "condition_value": 10, "reward_xp": 90, "reward_coins": 20},
    {"id": "quiz-marathon-25", "title": "Quiz Marathon", "description": "Complete 25 quizzes.", "icon": "Trophy", "condition_type": "quiz_completed", "condition_value": 25, "reward_xp": 140, "reward_coins": 30},
    {"id": "quiz-legend-50", "title": "Quiz Legend", "description": "Complete 50 quizzes.", "icon": "Crown", "condition_type": "quiz_completed", "condition_value": 50, "reward_xp": 220, "reward_coins": 45},
    {"id": "streak-3", "title": "3-Day Focus", "description": "Reach a 3-day learning streak.", "icon": "Flame", "condition_type": "login_streak", "condition_value": 3, "reward_xp": 25, "reward_coins": 6},
    {"id": "streak", "title": "7-Day Focus", "description": "Reach a 7-day learning streak.", "icon": "CalendarCheck2", "condition_type": "login_streak", "condition_value": 7, "reward_xp": 50, "reward_coins": 10},
    {"id": "streak-14", "title": "Focus Fortnight", "description": "Reach a 14-day learning streak.", "icon": "Star", "condition_type": "login_streak", "condition_value": 14, "reward_xp": 100, "reward_coins": 22},
    {"id": "streak-30", "title": "Monthly Rhythm", "description": "Reach a 30-day learning streak.", "icon": "Gem", "condition_type": "login_streak", "condition_value": 30, "reward_xp": 180, "reward_coins": 40},
    {"id": "xp-100", "title": "XP Starter", "description": "Earn 100 total XP.", "icon": "Sparkles", "condition_type": "total_xp", "condition_value": 100, "reward_xp": 20, "reward_coins": 5},
    {"id": "xp-500", "title": "XP Builder", "description": "Earn 500 total XP.", "icon": "Brain", "condition_type": "total_xp", "condition_value": 500, "reward_xp": 50, "reward_coins": 12},
    {"id": "xp-1000", "title": "XP Master", "description": "Earn 1000 total XP.", "icon": "Target", "condition_type": "total_xp", "condition_value": 1000, "reward_xp": 100, "reward_coins": 24},
    {"id": "level-3", "title": "Level Climber", "description": "Reach level 3.", "icon": "Award", "condition_type": "level_reached", "condition_value": 3, "reward_xp": 25, "reward_coins": 6},
    {"id": "level-5", "title": "Level Vanguard", "description": "Reach level 5.", "icon": "ShieldCheck", "condition_type": "level_reached", "condition_value": 5, "reward_xp": 70, "reward_coins": 15},
    {"id": "level-10", "title": "Level Hero", "description": "Reach level 10.", "icon": "Crown", "condition_type": "level_reached", "condition_value": 10, "reward_xp": 150, "reward_coins": 35},
]


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def current_utc_date() -> date:
    return datetime.now(timezone.utc).date()


def today_scope() -> str:
    return current_utc_date().isoformat()


def week_scope(reference_day: date | None = None) -> str:
    value = reference_day or current_utc_date()
    monday = value - timedelta(days=value.weekday())
    return monday.isoformat()


def mission_scope_for_type(mission_type: str) -> str:
    if mission_type == "daily":
        return today_scope()
    if mission_type == "weekly":
        return week_scope()
    return "global"


def quest_period_key(quest_scope: str) -> str:
    normalized_scope = str(quest_scope or "").strip().lower()
    if normalized_scope == "weekly":
        return week_scope()
    return today_scope()


def quest_refresh_cost(refresh_index: int) -> int:
    return QUEST_REFRESH_COSTS.get(max(1, int(refresh_index or 1)), 0)


def normalize_quest_scope(value: str | None) -> str:
    return "weekly" if str(value or "").strip().lower() == "weekly" else "daily"


def public_user(row: dict[str, Any]) -> dict[str, Any]:
    display_name = row.get("display_name") or row.get("email", "").split("@")[0]
    display_name_changed_at = parse_iso_datetime(row.get("display_name_updated_at"))
    next_display_name_change_at = None
    can_change_display_name = True
    cooldown_seconds_remaining = 0
    cooldown_days_remaining = 0
    if display_name_changed_at:
        candidate = display_name_changed_at + DISPLAY_NAME_CHANGE_COOLDOWN
        if candidate > datetime.now(timezone.utc):
            next_display_name_change_at = candidate
            can_change_display_name = False
            cooldown_seconds_remaining = max(1, int((candidate - datetime.now(timezone.utc)).total_seconds()))
            cooldown_days_remaining = max(1, int(((candidate - datetime.now(timezone.utc)).total_seconds() + 86399) // 86400))
    return {
        "id": str(row["id"]),
        "email": row["email"],
        "role": row.get("role", "student"),
        "displayName": display_name,
        "display_name": display_name,
        "name": display_name,
        "avatar": initials(display_name or row.get("email", "SL")),
        "avatarUrl": row.get("avatar_url") or "",
        "avatar_url": row.get("avatar_url") or "",
        "displayNameChangedAt": display_name_changed_at.isoformat() if display_name_changed_at else None,
        "display_name_changed_at": display_name_changed_at.isoformat() if display_name_changed_at else None,
        "nextDisplayNameChangeAt": next_display_name_change_at.isoformat() if next_display_name_change_at else None,
        "next_display_name_change_at": next_display_name_change_at.isoformat() if next_display_name_change_at else None,
        "canChangeDisplayName": can_change_display_name,
        "displayNameCooldownDaysRemaining": cooldown_days_remaining,
        "display_name_cooldown_days_remaining": cooldown_days_remaining,
        "displayNameCooldownRemaining": cooldown_seconds_remaining,
        "display_name_cooldown_remaining": cooldown_seconds_remaining,
    }


def initials(name: str) -> str:
    parts = [part for part in name.replace(".", " ").replace("_", " ").split(" ") if part]
    value = "".join(part[0].upper() for part in parts[:2])
    return value or "SL"


def default_profile_email(user_id: str) -> str:
    return f"{str(user_id).strip().lower()}@local.user"


def default_profile_display_name(email: str | None, user_id: str) -> str:
    normalized_email = str(email or "").strip()
    if normalized_email and "@" in normalized_email:
        return normalized_email.split("@", 1)[0]
    return f"User {str(user_id).strip()[:8]}"


def normalize_display_name(value: Any) -> str:
    normalized = re.sub(r"\s+", " ", str(value or "").strip())
    if len(normalized) < 2 or len(normalized) > 32:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": "Display name must be between 2 and 32 characters."},
        )
    return normalized


def next_level_xp(level: int) -> int:
    safe_level = max(0, level)
    return 120 + safe_level * 55


def clamp(value: int, minimum: int = 0, maximum: int = 100) -> int:
    return max(minimum, min(maximum, value))


def parse_iso_datetime(value: Any) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        return value.astimezone(timezone.utc) if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
            return parsed.astimezone(timezone.utc) if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
        except ValueError:
            return None
    return None


def parse_iso_date(value: Any) -> date | None:
    if not value:
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    if isinstance(value, str):
        try:
            return date.fromisoformat(value)
        except ValueError:
            pass
    parsed_datetime = parse_iso_datetime(value)
    if parsed_datetime:
        return parsed_datetime.date()
    return None


def iso_date_string(value: Any) -> str | None:
    parsed = parse_iso_date(value)
    return parsed.isoformat() if parsed else None


def weekday_label(value: date) -> str:
    labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
    return labels[value.weekday()]


def format_topic_label(value: str | None) -> str:
    if not value:
        return "Chung"
    normalized = re.sub(r"[_\-]+", " ", str(value)).strip()
    if not normalized:
        return "Chung"
    return " ".join(part[:1].upper() + part[1:] for part in normalized.split())


def resolve_level_progress(total_xp: int) -> dict[str, int]:
    safe_total_xp = max(0, int(total_xp))
    level = 0
    xp_into_level = safe_total_xp
    while xp_into_level >= next_level_xp(level):
        xp_into_level -= next_level_xp(level)
        level += 1
    return {
        "level": level,
        "next_level_xp": next_level_xp(level),
        "total_xp": safe_total_xp,
        "xp_into_level": xp_into_level,
    }


def resolve_buddy_mood(joy: int, energy: int, focus: int) -> str:
    if joy >= 90 and focus >= 82:
        return "levelUp"
    if joy >= 72:
        return "happy"
    if energy <= 34:
        return "calm"
    if focus >= 74:
        return "focus"
    return "idle"


def default_buddy_state(buddy: dict[str, Any] | None = None) -> dict[str, Any]:
    base_mood = (buddy or {}).get("mood") or (buddy or {}).get("default_mood") or "focus"
    return {
        "joy": 84,
        "energy": 76,
        "focus": 68,
        "mood": base_mood,
    }


def table_missing_error(error: Exception, table_name: str) -> bool:
    message = str(error).lower()
    return isinstance(error, UndefinedTable) or table_name.lower() in message


def calculate_streak(previous_streak: int, previous_last_active_at: Any, next_last_active_at: Any) -> int:
    next_active_at = parse_iso_datetime(next_last_active_at)
    if not next_active_at:
        return max(0, previous_streak)

    previous_active_at = parse_iso_datetime(previous_last_active_at)
    if not previous_active_at:
        return max(1, previous_streak or 0)

    next_day = next_active_at.date()
    previous_day = previous_active_at.date()
    if next_day == previous_day:
        return max(1, previous_streak or 0)
    if next_day == previous_day + timedelta(days=1):
        return max(1, previous_streak or 0) + 1
    return 1


def resolve_streak_at_reference(previous_streak: int, previous_last_active_at: Any, reference_at: Any) -> int:
    reference = parse_iso_datetime(reference_at)
    if not reference:
        return max(0, previous_streak or 0)

    previous_active_at = parse_iso_datetime(previous_last_active_at)
    if not previous_active_at:
        return 0

    day_delta = (reference.date() - previous_active_at.date()).days
    if day_delta <= 1:
        return max(0, previous_streak or 0)
    return 0


def json_value(value: Any) -> Any:
    if hasattr(value, "as_string"):
        return value.as_string()
    return value


def parse_datetime(value: Any) -> datetime:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    text = str(value).replace("Z", "+00:00")
    parsed = datetime.fromisoformat(text)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


class AppStore:
    def __init__(self) -> None:
        self._users: dict[str, dict[str, Any]] = {}
        self._users_by_email: dict[str, str] = {}
        self._stats: dict[str, dict[str, Any]] = {}
        self._user_buddies: dict[str, list[dict[str, Any]]] = {}
        self._buddy_states: dict[str, dict[str, dict[str, Any]]] = {}
        self._unlocked_models: dict[str, set[str]] = {}
        self._unlocked_backgrounds: dict[str, set[str]] = {}
        self._settings: dict[str, dict[str, Any]] = {}
        self._user_missions: dict[str, list[dict[str, Any]]] = {}
        self._custom_missions: dict[str, list[dict[str, Any]]] = {}
        self._attempts: dict[str, dict[str, Any]] = {}
        self._attempt_answers: dict[str, list[dict[str, Any]]] = {}
        self._adaptive_quiz_paths: dict[tuple[str, str, str], dict[str, Any]] = {}
        self._user_achievements: dict[str, list[dict[str, Any]]] = {}
        self._buddies_cache: list[dict[str, Any]] | None = None
        self._email_verification_otps: list[dict[str, Any]] = []
        self._generated_quiz_sessions: dict[str, dict[str, Any]] = {}
        self._postgres_table_exists_cache: dict[str, bool] = {}
        self._postgres_column_exists_cache: dict[tuple[str, str], bool] = {}
        self._progress_summary_cache: dict[str, dict[str, Any]] = {}
        self._stats_with_daily_check_in_cache: dict[str, dict[str, Any]] = {}
        self._dashboard_cache: dict[str, dict[str, Any]] = {}
        self._missions_cache: dict[str, dict[str, Any]] = {}
        self._ai_missions_cache: dict[str, dict[str, Any]] = {}
        self._visible_mission_items_cache: dict[str, dict[str, Any]] = {}
        self._stats_cache: dict[str, dict[str, Any]] = {}
        self._ensured_mission_rows_keys: set[str] = set()
        self._ensured_default_users: set[str] = set()
        self._postgres_progress_catalog_seeded = False
        self._postgres_quest_refresh_schema_ready = False
        self._postgres_adaptive_quiz_path_schema_ready = False

    @property
    def use_postgres(self) -> bool:
        return postgres_db is not None

    def quiz_session_expires_at(self) -> datetime:
        return datetime.now(timezone.utc) + timedelta(minutes=15)

    def resume_quiz_timer(self, user_id: str, quiz_id: str, remaining_seconds: int) -> dict[str, Any]:
        safe_remaining_seconds = max(0, min(int(remaining_seconds), 24 * 60 * 60))
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=safe_remaining_seconds)
        session_snapshot = self._generated_quiz_sessions.get(str(quiz_id))
        if session_snapshot and str(session_snapshot.get("user_id")) == str(user_id):
            session_snapshot["expiresAt"] = expires_at.isoformat()

        if self.use_postgres:
            updated_row = postgres_db.execute_returning(
                """
                update quiz_sessions
                set expires_at = %s
                where id = %s::uuid and user_id = %s::uuid
                returning id
                """,
                (expires_at, quiz_id, user_id),
            )
            if not updated_row and not session_snapshot:
                raise HTTPException(status_code=404, detail="Quiz session not found")
        elif not session_snapshot:
            raise HTTPException(status_code=404, detail="Quiz session not found")

        return {
            "quizId": quiz_id,
            "expiresAt": expires_at.isoformat(),
        }

    @property
    def use_supabase(self) -> bool:
        return supabase is not None and not self.use_postgres

    def postgres_table_exists(self, table_name: str) -> bool:
        if not self.use_postgres:
            return False
        if table_name in self._postgres_table_exists_cache:
            return self._postgres_table_exists_cache[table_name]

        row = postgres_db.fetch_one(
            """
            select exists (
              select 1
              from information_schema.tables
              where table_schema = 'public' and table_name = %s
            ) as exists
            """,
            (table_name,),
        )
        exists = bool(row["exists"]) if row else False
        self._postgres_table_exists_cache[table_name] = exists
        return exists

    def postgres_column_exists(self, table_name: str, column_name: str) -> bool:
        if not self.use_postgres:
            return False
        cache_key = (table_name, column_name)
        if cache_key in self._postgres_column_exists_cache:
            return self._postgres_column_exists_cache[cache_key]

        row = postgres_db.fetch_one(
            """
            select exists (
              select 1
              from information_schema.columns
              where table_schema = 'public'
                and table_name = %s
                and column_name = %s
            ) as exists
            """,
            (table_name, column_name),
        )
        exists = bool(row["exists"]) if row else False
        self._postgres_column_exists_cache[cache_key] = exists
        return exists

    def ensure_postgres_adaptive_quiz_path_schema(self) -> None:
        if not self.use_postgres or self._postgres_adaptive_quiz_path_schema_ready:
            return

        with postgres_db.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    create table if not exists user_adaptive_quiz_paths (
                      user_id uuid not null references profiles(id) on delete cascade,
                      mode text not null default 'vocabulary',
                      topic_key text not null default 'all',
                      topic_id uuid null references quiz_topics(id) on delete set null,
                      base_cefr text not null default 'A1',
                      probe_cefr text,
                      probe_ratio numeric not null default 0,
                      strong_streak integer not null default 0,
                      weak_streak integer not null default 0,
                      total_auto_quizzes integer not null default 0,
                      last_accuracy numeric,
                      last_probe_accuracy numeric,
                      metadata jsonb not null default '{}'::jsonb,
                      created_at timestamptz not null default now(),
                      updated_at timestamptz not null default now(),
                      primary key (user_id, mode, topic_key)
                    )
                    """
                )
                cursor.execute(
                    """
                    create index if not exists user_adaptive_quiz_paths_user_idx
                    on user_adaptive_quiz_paths(user_id, mode)
                    """
                )
            connection.commit()
        self._postgres_table_exists_cache["user_adaptive_quiz_paths"] = True
        self._postgres_adaptive_quiz_path_schema_ready = True

    def normalize_cefr_level(self, value: Any, fallback: str = "A1") -> str:
        normalized = str(value or "").strip().upper()
        return normalized if normalized in CEFR_LEVELS else fallback

    def next_cefr_level(self, level: str | None) -> str | None:
        normalized = self.normalize_cefr_level(level)
        index = CEFR_LEVELS.index(normalized)
        if index >= len(CEFR_LEVELS) - 1:
            return None
        return CEFR_LEVELS[index + 1]

    def adaptive_path_key(self, user_id: str, mode: str | None, topic_id: str | None) -> tuple[str, str, str]:
        safe_mode = str(mode or "vocabulary").strip().lower() or "vocabulary"
        topic_key = str(topic_id or "all")
        return (str(user_id), safe_mode, topic_key)

    def default_adaptive_path_state(self, user_id: str, mode: str | None, topic_id: str | None, base_cefr: str | None = None) -> dict[str, Any]:
        safe_base = self.normalize_cefr_level(base_cefr)
        return {
            "userId": str(user_id),
            "mode": str(mode or "vocabulary").strip().lower() or "vocabulary",
            "topicId": str(topic_id) if topic_id else None,
            "topicKey": str(topic_id or "all"),
            "baseCefr": safe_base,
            "probeCefr": self.next_cefr_level(safe_base),
            "probeRatio": 0.0,
            "strongStreak": 0,
            "weakStreak": 0,
            "totalAutoQuizzes": 0,
            "lastAccuracy": None,
            "lastProbeAccuracy": None,
            "metadata": {},
        }

    def read_user_overall_cefr(self, user_id: str) -> str:
        try:
            from backend.proficiency.service import get_user_proficiency

            prof = get_user_proficiency(user_id)
            return self.normalize_cefr_level((prof or {}).get("overallCefr"))
        except Exception:
            return "A1"

    def read_user_cefr_for_mode(self, user_id: str, mode: str | None) -> str:
        target_skill = str(mode or "vocabulary").strip().lower() or "vocabulary"
        if target_skill == "listening":
            target_skill = "reading"
        try:
            from backend.proficiency.service import get_user_proficiency

            prof = get_user_proficiency(user_id) or {}
            for skill in prof.get("skills") or []:
                if str(skill.get("skill") or "").strip().lower() == target_skill:
                    return self.normalize_cefr_level(skill.get("cefrLevel"), self.normalize_cefr_level(prof.get("overallCefr")))
            return self.normalize_cefr_level(prof.get("overallCefr"))
        except Exception:
            return "A1"

    def get_adaptive_path_state(self, user_id: str, mode: str | None, topic_id: str | None) -> dict[str, Any]:
        key = self.adaptive_path_key(user_id, mode, topic_id)
        if not self.use_postgres:
            if key not in self._adaptive_quiz_paths:
                self._adaptive_quiz_paths[key] = self.default_adaptive_path_state(
                    user_id,
                    mode,
                    topic_id,
                    self.read_user_cefr_for_mode(user_id, mode),
                )
            return deepcopy(self._adaptive_quiz_paths[key])

        self.ensure_postgres_adaptive_quiz_path_schema()
        row = postgres_db.fetch_one(
            """
            select *
            from user_adaptive_quiz_paths
            where user_id = %s::uuid and mode = %s and topic_key = %s
            """,
            (user_id, key[1], key[2]),
        )
        if not row:
            state = self.default_adaptive_path_state(user_id, mode, topic_id, self.read_user_cefr_for_mode(user_id, mode))
            self.save_adaptive_path_state(state)
            return state

        base_cefr = self.normalize_cefr_level(row.get("base_cefr"))
        return {
            "userId": str(row["user_id"]),
            "mode": str(row["mode"] or "vocabulary"),
            "topicId": str(row["topic_id"]) if row.get("topic_id") else None,
            "topicKey": str(row["topic_key"] or "all"),
            "baseCefr": base_cefr,
            "probeCefr": row.get("probe_cefr") or self.next_cefr_level(base_cefr),
            "probeRatio": float(row.get("probe_ratio") or 0.0),
            "strongStreak": int(row.get("strong_streak") or 0),
            "weakStreak": int(row.get("weak_streak") or 0),
            "totalAutoQuizzes": int(row.get("total_auto_quizzes") or 0),
            "lastAccuracy": float(row["last_accuracy"]) if row.get("last_accuracy") is not None else None,
            "lastProbeAccuracy": float(row["last_probe_accuracy"]) if row.get("last_probe_accuracy") is not None else None,
            "metadata": row.get("metadata") or {},
        }

    def save_adaptive_path_state(self, state: dict[str, Any]) -> None:
        key = self.adaptive_path_key(str(state["userId"]), str(state.get("mode") or "vocabulary"), state.get("topicId"))
        normalized_state = deepcopy(state)
        normalized_state["topicKey"] = key[2]
        normalized_state["baseCefr"] = self.normalize_cefr_level(normalized_state.get("baseCefr"))
        normalized_state["probeCefr"] = normalized_state.get("probeCefr") or self.next_cefr_level(normalized_state["baseCefr"])

        if not self.use_postgres:
            self._adaptive_quiz_paths[key] = normalized_state
            return

        self.ensure_postgres_adaptive_quiz_path_schema()
        postgres_db.execute(
            """
            insert into user_adaptive_quiz_paths (
              user_id, mode, topic_key, topic_id, base_cefr, probe_cefr, probe_ratio,
              strong_streak, weak_streak, total_auto_quizzes, last_accuracy,
              last_probe_accuracy, metadata, updated_at
            )
            values (%s::uuid, %s, %s, %s::uuid, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, now())
            on conflict (user_id, mode, topic_key) do update set
              topic_id = excluded.topic_id,
              base_cefr = excluded.base_cefr,
              probe_cefr = excluded.probe_cefr,
              probe_ratio = excluded.probe_ratio,
              strong_streak = excluded.strong_streak,
              weak_streak = excluded.weak_streak,
              total_auto_quizzes = excluded.total_auto_quizzes,
              last_accuracy = excluded.last_accuracy,
              last_probe_accuracy = excluded.last_probe_accuracy,
              metadata = excluded.metadata,
              updated_at = now()
            """,
            (
                normalized_state["userId"],
                key[1],
                key[2],
                normalized_state.get("topicId"),
                normalized_state["baseCefr"],
                normalized_state.get("probeCefr"),
                float(normalized_state.get("probeRatio") or 0.0),
                int(normalized_state.get("strongStreak") or 0),
                int(normalized_state.get("weakStreak") or 0),
                int(normalized_state.get("totalAutoQuizzes") or 0),
                normalized_state.get("lastAccuracy"),
                normalized_state.get("lastProbeAccuracy"),
                json.dumps(normalized_state.get("metadata") or {}, ensure_ascii=False),
            ),
        )

    def build_adaptive_level_plan(self, state: dict[str, Any], count: int | None = None) -> dict[str, Any]:
        safe_count = max(1, min(int(count or ADAPTIVE_QUIZ_DEFAULT_COUNT), 20))
        base_level = self.normalize_cefr_level(state.get("baseCefr"))
        probe_level = state.get("probeCefr") or self.next_cefr_level(base_level)
        if probe_level not in CEFR_LEVELS:
            probe_level = None
        ratio = float(state.get("probeRatio") or 0.0)
        ratio = min(1.0, max(0.0, min(ADAPTIVE_PROBE_RATIOS, key=lambda item: abs(item - ratio))))
        if not probe_level:
            ratio = 0.0
        probe_count = min(safe_count, round(safe_count * ratio))
        base_count = safe_count - probe_count
        if ratio > 0 and probe_count == 0:
            probe_count = 1
            base_count = max(0, safe_count - probe_count)

        levels = ([base_level] * base_count) + ([probe_level] * probe_count if probe_level else [])
        if not levels:
            levels = [base_level] * safe_count
        random.shuffle(levels)
        distribution: dict[str, int] = {}
        for level in levels:
            distribution[level] = distribution.get(level, 0) + 1

        return {
            "count": safe_count,
            "baseCefr": base_level,
            "probeCefr": probe_level,
            "probeRatio": ratio,
            "levels": levels,
            "distribution": distribution,
        }

    def format_adaptive_plan_summary(self, distribution: dict[str, int]) -> str:
        return " + ".join(f"{count} {level}" for level, count in sorted(distribution.items(), key=lambda item: CEFR_LEVELS.index(item[0])))

    def normalize_adaptive_mode(self, mode: str | None) -> str:
        normalized = str(mode or "vocabulary").strip().lower()
        return normalized if normalized in ADAPTIVE_ALLOWED_MODES else "vocabulary"

    def list_adaptive_topic_options(self) -> list[dict[str, Any]]:
        if not self.use_postgres:
            return []

        rows = postgres_db.fetch_all(
            """
            select
              t.id,
              t.slug,
              t.name,
              t.description,
              exists (
                select 1
                from quiz_bank_questions q
                where q.topic_id = t.id
                  and q.skill = 'vocabulary'
                  and q.dictionary_word_id is not null
              ) as has_vocabulary,
              exists (
                select 1
                from reading_passages rp
                join quiz_bank_questions q on q.passage_id = rp.id
                where rp.topic_id = t.id
                  and q.skill = 'reading'
                  and q.status = 'published'
              ) as has_reading,
              exists (
                select 1
                from reading_passages rp
                join quiz_bank_questions q on q.passage_id = rp.id
                where rp.topic_id = t.id
                  and q.skill = 'listening'
                  and q.status = 'published'
              ) as has_listening
            from quiz_topics t
            where t.is_active = true
            order by t.display_order, t.name
            """
        )
        topics: list[dict[str, Any]] = []
        for row in rows:
            available_modes = [
                mode
                for mode, field in (
                    ("vocabulary", "has_vocabulary"),
                    ("reading", "has_reading"),
                    ("listening", "has_listening"),
                )
                if row.get(field)
            ]
            if not available_modes:
                continue
            topics.append(
                {
                    "id": str(row["id"]),
                    "slug": row.get("slug") or "",
                    "name": row.get("name") or row.get("slug") or "Topic",
                    "description": row.get("description") or "",
                    "availableModes": available_modes,
                }
            )
        return topics

    def has_adaptive_vocabulary_bank(self) -> bool:
        if not self.use_postgres:
            return False

        row = postgres_db.fetch_one(
            """
            select exists (
              select 1
              from quiz_bank_questions q
              join dictionary_words dw on dw.id = q.dictionary_word_id
              where q.skill = 'vocabulary'
                and q.dictionary_word_id is not null
                and dw.is_active = true
            ) as exists
            """
        )
        return bool(row and row.get("exists"))

    def build_adaptive_planner_context(self, user_id: str, count: int | None = None) -> tuple[dict[str, Any], dict[str, Any]]:
        global_state = self.get_adaptive_path_state(user_id, ADAPTIVE_PATH_GLOBAL_MODE, None)
        metadata = dict(global_state.get("metadata") or {})
        try:
            from backend.proficiency.service import get_user_proficiency

            proficiency = get_user_proficiency(user_id) or {}
        except Exception:
            proficiency = {}

        context = {
            "count": max(1, min(int(count or ADAPTIVE_QUIZ_DEFAULT_COUNT), 20)),
            "overallCefr": self.normalize_cefr_level(proficiency.get("overallCefr")),
            "skills": proficiency.get("skills") or [],
            "recentResults": list(metadata.get("recentResults") or [])[-8:],
            "topics": self.list_adaptive_topic_options(),
            "totalAutoQuizzes": int(global_state.get("totalAutoQuizzes") or 0),
            "vocabularyAvailable": self.has_adaptive_vocabulary_bank(),
        }
        return context, global_state

    def topic_name_from_options(self, topic_id: str | None, topics: list[dict[str, Any]]) -> str | None:
        if not topic_id:
            return None
        topic = next((item for item in topics if str(item.get("id")) == str(topic_id)), None)
        if not topic:
            return None
        return str(topic.get("name") or topic.get("slug") or "").strip() or None

    def adaptive_retry_selection_from_recent(self, context: dict[str, Any]) -> dict[str, Any] | None:
        recent = [item for item in list(context.get("recentResults") or []) if isinstance(item, dict)]
        if not recent:
            return None
        latest = recent[-1]
        mode = str(latest.get("mode") or "").strip().lower()
        if mode not in {"reading", "listening"}:
            return None
        accuracy = latest.get("accuracy")
        if accuracy is None or float(accuracy) >= 60:
            return None
        topic_id = str(latest.get("topicId") or "").strip() or None
        if not topic_id:
            return None
        topics = context.get("topics") or []
        topic_name = self.topic_name_from_options(topic_id, topics) or latest.get("topicName") or "Personalized practice"
        return {
            "mode": mode,
            "topicId": topic_id,
            "topicName": topic_name,
            "reason": "Buddy Path is keeping the same level and topic, then switching to a different passage for a cleaner retry.",
            "nodeTitle": topic_name,
        }

    def resolve_adaptive_path_selection(
        self,
        user_id: str,
        count: int | None,
        mode: str | None = None,
        topic_id: str | None = None,
    ) -> tuple[dict[str, Any], str, dict[str, Any], dict[str, Any]]:
        context, global_state = self.build_adaptive_planner_context(user_id, count)
        topics = context.get("topics") or []

        if mode or topic_id:
            safe_mode = self.normalize_adaptive_mode(mode)
            topic_name = self.topic_name_from_options(topic_id, topics)
            selection = {
                "mode": safe_mode,
                "topicId": str(topic_id) if topic_id else None,
                "topicName": topic_name or "Mixed practice",
                "reason": "Buddy Path is using the selected practice setup.",
                "nodeTitle": topic_name or "Mixed practice",
            }
            return selection, "manual", context, global_state

        retry_selection = self.adaptive_retry_selection_from_recent(context)
        if retry_selection:
            return retry_selection, "review", context, global_state

        selection, source = generate_adaptive_quiz_plan(context)
        selected_topic_id = selection.get("topicId")
        topic_name = self.topic_name_from_options(selected_topic_id, topics)
        if topic_name:
            selection["topicName"] = topic_name
        return selection, source, context, global_state

    def build_adaptive_path_map(self, global_state: dict[str, Any], selection: dict[str, Any]) -> dict[str, Any]:
        metadata = dict(global_state.get("metadata") or {})
        recent = [item for item in list(metadata.get("recentResults") or []) if isinstance(item, dict)]
        total_auto_quizzes = int(global_state.get("totalAutoQuizzes") or 0)
        gate_count = 6
        chapter = total_auto_quizzes // gate_count + 1
        gate = total_auto_quizzes % gate_count + 1
        selected_mode = self.normalize_adaptive_mode(selection.get("mode"))
        selected_topic_name = str(selection.get("topicName") or selection.get("nodeTitle") or "Personalized practice")
        mode_cycle = ("vocabulary", "reading", "listening")

        nodes: list[dict[str, Any]] = []
        completed_recent = recent[-(gate - 1) :] if gate > 1 else []
        for index in range(1, gate_count + 1):
            if index < gate:
                recent_item = completed_recent[index - gate] if index - gate >= -len(completed_recent) else {}
                status_value = "completed"
                node_mode = self.normalize_adaptive_mode(str(recent_item.get("mode") or mode_cycle[(index - 1) % len(mode_cycle)]))
                topic_name = recent_item.get("topicName") or recent_item.get("topic") or None
            elif index == gate:
                status_value = "active"
                node_mode = selected_mode
                topic_name = selected_topic_name
            else:
                status_value = "locked"
                node_mode = mode_cycle[(chapter + index - 2) % len(mode_cycle)]
                topic_name = None

            nodes.append(
                {
                    "id": f"chapter-{chapter}-gate-{index}",
                    "label": f"Gate {index}",
                    "status": status_value,
                    "mode": node_mode,
                    "topicName": topic_name,
                }
            )

        return {
            "chapter": chapter,
            "gate": gate,
            "gateCount": gate_count,
            "progressPercent": round(((gate - 1) / gate_count) * 100),
            "title": f"Part {chapter}, Gate {gate}",
            "nodes": nodes,
        }

    def get_adaptive_quiz_path_preview(self, user_id: str, count: int | None = None, mode: str | None = None, topic_id: str | None = None) -> dict[str, Any]:
        selection, source, _context, global_state = self.resolve_adaptive_path_selection(user_id, count, mode, topic_id)
        selected_mode = self.normalize_adaptive_mode(selection.get("mode"))
        selected_topic_id = selection.get("topicId")
        state = self.get_adaptive_path_state(user_id, selected_mode, selected_topic_id)
        plan = self.build_adaptive_level_plan(state, count)
        return {
            "enabled": True,
            "source": source,
            "mode": state["mode"],
            "selectedMode": state["mode"],
            "topicId": state.get("topicId"),
            "selectedTopicName": selection.get("topicName"),
            "reason": selection.get("reason"),
            "nodeTitle": selection.get("nodeTitle") or selection.get("topicName"),
            "baseCefr": plan["baseCefr"],
            "probeCefr": plan["probeCefr"],
            "probeRatio": plan["probeRatio"],
            "strongStreak": state.get("strongStreak", 0),
            "weakStreak": state.get("weakStreak", 0),
            "totalAutoQuizzes": state.get("totalAutoQuizzes", 0),
            "lastAccuracy": state.get("lastAccuracy"),
            "lastProbeAccuracy": state.get("lastProbeAccuracy"),
            "nextQuiz": {
                "count": plan["count"],
                "distribution": plan["distribution"],
                "summary": self.format_adaptive_plan_summary(plan["distribution"]),
            },
            "pathMap": self.build_adaptive_path_map(global_state, selection),
            "message": "Buddy Path will keep your current level stable and gradually add harder questions when your recent results are strong.",
        }

    def ensure_postgres_quest_refresh_schema(self) -> None:
        if not self.use_postgres or self._postgres_quest_refresh_schema_ready:
            return

        with postgres_db.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    alter table if exists missions
                      add column if not exists owner_user_id uuid references profiles(id) on delete cascade,
                      add column if not exists generated_by text,
                      add column if not exists generated_reason text,
                      add column if not exists refresh_cost integer not null default 0,
                      add column if not exists refresh_index integer not null default 0,
                      add column if not exists quest_scope text,
                      add column if not exists period_key text,
                      add column if not exists difficulty text,
                      add column if not exists buddy_reward text,
                      add column if not exists metadata jsonb not null default '{}'::jsonb
                    """
                )
                cursor.execute(
                    """
                    create index if not exists missions_owner_scope_period_idx
                      on missions(owner_user_id, type, quest_scope, period_key, is_active)
                    """
                )
                cursor.execute(
                    """
                    alter table if exists user_missions
                      add column if not exists is_visible boolean not null default true
                    """
                )
                cursor.execute(
                    """
                    create index if not exists user_missions_user_visible_scope_idx
                      on user_missions(user_id, date_scope, is_visible, created_at)
                    """
                )
                cursor.execute(
                    """
                    create table if not exists quest_refresh_logs (
                      id uuid primary key default gen_random_uuid(),
                      user_id uuid not null references profiles(id) on delete cascade,
                      quest_scope text not null,
                      period_key text not null,
                      refresh_index integer not null,
                      refresh_cost integer not null default 0,
                      status text not null default 'applied',
                      created_at timestamptz not null default now(),
                      updated_at timestamptz not null default now(),
                      unique(user_id, quest_scope, period_key, refresh_index)
                    )
                    """
                )
                cursor.execute(
                    """
                    create index if not exists quest_refresh_logs_user_scope_period_idx
                      on quest_refresh_logs(user_id, quest_scope, period_key, created_at desc)
                    """
                )
            connection.commit()

        self._postgres_table_exists_cache.pop("quest_refresh_logs", None)
        self._postgres_column_exists_cache = {
            key: value
            for key, value in self._postgres_column_exists_cache.items()
            if key[0] not in {"missions", "user_missions", "quest_refresh_logs"}
        }
        self._postgres_quest_refresh_schema_ready = True

    def _table(self, table: str):
        if not supabase:
            raise RuntimeError("Supabase is not configured")
        return supabase.table(table)

    def _invalidate_user_caches(self, user_id: str) -> None:
        cache_key = str(user_id)
        self._progress_summary_cache.pop(cache_key, None)
        self._stats_with_daily_check_in_cache.pop(cache_key, None)
        self._stats_cache.pop(cache_key, None)
        self._dashboard_cache.pop(cache_key, None)
        mission_cache_keys = [key for key in self._missions_cache if key.startswith(f"{cache_key}:")]
        for mission_cache_key in mission_cache_keys:
            self._missions_cache.pop(mission_cache_key, None)
        ai_mission_cache_keys = [key for key in self._ai_missions_cache if key.startswith(f"{cache_key}:")]
        for ai_mission_cache_key in ai_mission_cache_keys:
            self._ai_missions_cache.pop(ai_mission_cache_key, None)
        visible_cache_keys = [key for key in self._visible_mission_items_cache if key.startswith(f"{cache_key}:")]
        for visible_cache_key in visible_cache_keys:
            self._visible_mission_items_cache.pop(visible_cache_key, None)
        ensured_keys = [key for key in self._ensured_mission_rows_keys if key.startswith(f"{cache_key}:")]
        for ensured_key in ensured_keys:
            self._ensured_mission_rows_keys.discard(ensured_key)

    def _mark_user_defaults_ensured(self, user_id: str) -> None:
        self._ensured_default_users.add(str(user_id))

    def _ensure_user_defaults_postgres_cached(self, user_id: str, cursor: Any) -> None:
        if str(user_id) in self._ensured_default_users:
            return
        self._ensure_user_defaults_postgres(user_id, cursor)
        self._mark_user_defaults_ensured(user_id)

    def _progress_summary_fingerprint(self, stats: dict[str, Any]) -> tuple[int, int, int, int, int, int]:
        normalized = self.normalize_stats_row(stats)
        return (
            int(normalized.get("total_quizzes", 0) or 0),
            int(normalized.get("total_correct_answers", 0) or 0),
            int(normalized.get("total_study_minutes", 0) or 0),
            int(normalized.get("xp", 0) or 0),
            int(normalized.get("coins", 0) or 0),
            int(normalized.get("streak", 0) or 0),
        )

    def _stats_snapshot_for_ai_missions(self, user_id: str) -> dict[str, Any]:
        if self.use_postgres:
            row = postgres_db.fetch_one("select * from user_stats where user_id = %s::uuid", (user_id,))
            if row:
                return self.normalize_stats_row(dict(row))
            return self.normalize_stats_row({"user_id": user_id, **deepcopy(NEW_USER_STATS)})

        if self.use_supabase:
            rows = self._table("user_stats").select("*").eq("user_id", user_id).execute().data
            if rows:
                return self.normalize_stats_row(rows[0])
            return self.normalize_stats_row({"user_id": user_id, **deepcopy(NEW_USER_STATS)})

        current = self._stats.get(user_id)
        if current:
            return self.normalize_stats_row(current)
        return self.normalize_stats_row({"user_id": user_id, **deepcopy(NEW_USER_STATS)})

    def _ai_mission_definitions(self, user_id: str) -> list[dict[str, Any]]:
        stats = self._stats_snapshot_for_ai_missions(user_id)
        cache_key = f"{user_id}:{self._progress_summary_fingerprint(stats)}:{today_scope()}:{week_scope()}"
        cached = self._ai_missions_cache.get(cache_key)
        if cached and monotonic() - float(cached.get("created_at", 0.0)) < FAST_RESPONSE_CACHE_TTL_SECONDS:
            return deepcopy(cached["value"])
        xp7days, _ = self.build_weekly_xp_activity(user_id)
        topic_progress = self.build_topic_progress(user_id)
        weak_topics = [item["topic"] for item in topic_progress if item["score"] < 60][:2]
        strong_topics = [item["topic"] for item in topic_progress if item["score"] >= 80][:2]
        total_weekly_xp = sum(xp7days)
        total_quizzes = int(stats.get("total_quizzes", 0) or 0)
        streak = int(stats.get("streak", 0) or 0)
        daily_focus_reward_xp = 24 if weak_topics else 20
        daily_focus_reward_coins = 6 if weak_topics else 5
        daily_momentum_target = 2 if total_weekly_xp >= 60 or total_quizzes >= 4 else 1
        daily_momentum_reward_xp = 28 if daily_momentum_target == 2 else 18
        daily_momentum_reward_coins = 7 if daily_momentum_target == 2 else 4
        weekly_consistency_target = 5 if streak >= 3 or total_weekly_xp >= 40 else 3
        weekly_consistency_reward_xp = 88 if weekly_consistency_target >= 5 else 62
        weekly_consistency_reward_coins = 18 if weekly_consistency_target >= 5 else 12

        focus_topic = weak_topics[0] if weak_topics else strong_topics[0] if strong_topics else "general"
        focus_tone = "weakness" if weak_topics else "strength" if strong_topics else "start"
        focus_topic_label = format_topic_label(focus_topic)
        if focus_tone == "weakness":
            focus_hint = f"Làm 1 quiz ngắn để cải thiện chủ đề {focus_topic_label}."
        elif focus_tone == "strength":
            focus_hint = f"Làm 1 quiz để giữ phong độ tốt ở chủ đề {focus_topic_label}."
        else:
            focus_hint = "Làm 1 quiz đầu tiên hôm nay để AI có thêm dữ liệu gợi ý."
        momentum_hint = f"Hoàn thành {daily_momentum_target} quiz để biểu đồ XP tuần tiếp tục tăng."
        consistency_hint = f"Hoàn thành {weekly_consistency_target} quiz trong tuần để giữ nhịp tiến bộ đều."

        value = [
            {
                "id": AI_MISSION_IDS["daily_focus"],
                "type": "daily",
                "target_type": "quiz_completed",
                "target_value": 1,
                "title": "AI focus mission",
                "title_key": "missions.generated.dailyFocus.title",
                "title_params": {"topic": focus_topic_label},
                "description": focus_hint,
                "description_key": f"missions.generated.dailyFocus.description.{focus_tone}",
                "description_params": {"topic": focus_topic_label},
                "reward_xp": daily_focus_reward_xp,
                "reward_coins": daily_focus_reward_coins,
            },
            {
                "id": AI_MISSION_IDS["daily_momentum"],
                "type": "daily",
                "target_type": "news_read",
                "target_value": daily_momentum_target,
                "title": "AI momentum mission",
                "title_key": "missions.generated.dailyMomentumRead.title",
                "title_params": {"count": daily_momentum_target},
                "description": momentum_hint,
                "description_key": "missions.generated.dailyMomentumRead.description",
                "description_params": {"count": daily_momentum_target},
                "reward_xp": daily_momentum_reward_xp,
                "reward_coins": daily_momentum_reward_coins,
            },
            {
                "id": AI_MISSION_IDS["weekly_consistency"],
                "type": "weekly",
                "target_type": "quiz_completed",
                "target_value": weekly_consistency_target,
                "title": "AI consistency mission",
                "title_key": "missions.generated.weeklyConsistency.title",
                "title_params": {"count": weekly_consistency_target},
                "description": consistency_hint,
                "description_key": "missions.generated.weeklyConsistency.description",
                "description_params": {"count": weekly_consistency_target},
                "reward_xp": weekly_consistency_reward_xp,
                "reward_coins": weekly_consistency_reward_coins,
            },
        ]
        self._ai_missions_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(value)}
        return value

    def _mission_definitions(self, user_id: str | None = None, *, include_dynamic: bool = False) -> list[dict[str, Any]]:
        definitions = list(MISSION_DEFINITIONS)
        if include_dynamic and user_id:
            definitions.extend(self._ai_mission_definitions(user_id))
            definitions.extend(deepcopy(self._custom_missions.get(user_id, [])))
        return definitions

    def _achievement_definitions(self) -> list[dict[str, Any]]:
        return ACHIEVEMENT_DEFINITIONS

    def _row_matches_scope(self, row: dict[str, Any], mission_type: str) -> bool:
        return str(row.get("date_scope") or "") == mission_scope_for_type(mission_type)

    def _metric_value(self, stats: dict[str, Any], metric_type: str) -> int:
        normalized = self.normalize_stats_row(stats)
        if metric_type == "quiz_completed":
            return int(normalized.get("total_quizzes", 0) or 0)
        if metric_type == "login_streak":
            return int(normalized.get("streak", 0) or 0)
        if metric_type == "total_xp":
            return int(normalized.get("xp", 0) or 0)
        if metric_type == "level_reached":
            return int(normalized.get("level", 0) or 0)
        if metric_type == "coins_collected":
            return int(normalized.get("coins", 0) or 0)
        return 0

    def _seed_progress_catalog_postgres(self) -> None:
        if not self.use_postgres:
            return
        if self._postgres_progress_catalog_seeded:
            return
        try:
            existing = postgres_db.fetch_one(
                """
                select
                  exists(select 1 from missions limit 1) as missions_ready,
                  exists(select 1 from achievements limit 1) as achievements_ready
                """
            )
            if existing and bool(existing.get("missions_ready")) and bool(existing.get("achievements_ready")):
                self._postgres_progress_catalog_seeded = True
                return
        except UndefinedTable:
            pass
        with postgres_db.connect() as connection:
            with connection.cursor() as cursor:
                self._upsert_mission_definitions_postgres(cursor, self._mission_definitions())
                for achievement in self._achievement_definitions():
                    cursor.execute(
                        """
                        insert into achievements (id, title, description, icon, condition_type, condition_value, reward_xp, reward_coins, created_at)
                        values (%s, %s, %s, %s, %s, %s, %s, %s, now())
                        on conflict (id) do update set
                          title = excluded.title,
                          description = excluded.description,
                          icon = excluded.icon,
                          condition_type = excluded.condition_type,
                          condition_value = excluded.condition_value,
                          reward_xp = excluded.reward_xp,
                          reward_coins = excluded.reward_coins
                        """,
                        (
                            achievement["id"],
                            achievement["title"],
                            achievement["description"],
                            achievement["icon"],
                            achievement["condition_type"],
                            achievement["condition_value"],
                            achievement["reward_xp"],
                            achievement["reward_coins"],
                        ),
                    )
            connection.commit()
        self._postgres_progress_catalog_seeded = True

    def _upsert_mission_definitions_postgres(self, cursor: Any, definitions: list[dict[str, Any]]) -> None:
        if not definitions:
            return
        has_owner_user_id = self.postgres_column_exists("missions", "owner_user_id")
        has_generated_by = self.postgres_column_exists("missions", "generated_by")
        has_generated_reason = self.postgres_column_exists("missions", "generated_reason")
        has_refresh_cost = self.postgres_column_exists("missions", "refresh_cost")
        has_refresh_index = self.postgres_column_exists("missions", "refresh_index")
        has_quest_scope = self.postgres_column_exists("missions", "quest_scope")
        has_period_key = self.postgres_column_exists("missions", "period_key")
        has_difficulty = self.postgres_column_exists("missions", "difficulty")
        has_buddy_reward = self.postgres_column_exists("missions", "buddy_reward")
        has_metadata = self.postgres_column_exists("missions", "metadata")
        columns = ["id", "title", "description", "type", "target_type", "target_value", "reward_xp", "reward_coins", "is_active"]
        updates = [
            "title = excluded.title",
            "description = excluded.description",
            "type = excluded.type",
            "target_type = excluded.target_type",
            "target_value = excluded.target_value",
            "reward_xp = excluded.reward_xp",
            "reward_coins = excluded.reward_coins",
            "is_active = excluded.is_active",
        ]
        if has_owner_user_id:
            columns.append("owner_user_id")
            updates.append("owner_user_id = excluded.owner_user_id")
        if has_generated_by:
            columns.append("generated_by")
            updates.append("generated_by = excluded.generated_by")
        if has_generated_reason:
            columns.append("generated_reason")
            updates.append("generated_reason = excluded.generated_reason")
        if has_refresh_cost:
            columns.append("refresh_cost")
            updates.append("refresh_cost = excluded.refresh_cost")
        if has_refresh_index:
            columns.append("refresh_index")
            updates.append("refresh_index = excluded.refresh_index")
        if has_quest_scope:
            columns.append("quest_scope")
            updates.append("quest_scope = excluded.quest_scope")
        if has_period_key:
            columns.append("period_key")
            updates.append("period_key = excluded.period_key")
        if has_difficulty:
            columns.append("difficulty")
            updates.append("difficulty = excluded.difficulty")
        if has_buddy_reward:
            columns.append("buddy_reward")
            updates.append("buddy_reward = excluded.buddy_reward")
        if has_metadata:
            columns.append("metadata")
            updates.append("metadata = excluded.metadata")

        row_placeholders: list[str] = []
        params: list[Any] = []
        for mission in definitions:
            values: list[Any] = [
                mission["id"],
                mission["title"],
                mission["description"],
                mission["type"],
                mission["target_type"],
                mission["target_value"],
                mission["reward_xp"],
                mission["reward_coins"],
                bool(mission.get("is_active", True)),
            ]
            if has_owner_user_id:
                values.append(mission.get("owner_user_id"))
            if has_generated_by:
                values.append(mission.get("generated_by"))
            if has_generated_reason:
                values.append(mission.get("generated_reason"))
            if has_refresh_cost:
                values.append(int(mission.get("refresh_cost", 0) or 0))
            if has_refresh_index:
                values.append(int(mission.get("refresh_index", 0) or 0))
            if has_quest_scope:
                values.append(mission.get("quest_scope"))
            if has_period_key:
                values.append(mission.get("period_key"))
            if has_difficulty:
                values.append(mission.get("difficulty"))
            if has_buddy_reward:
                values.append(mission.get("buddy_reward"))
            if has_metadata:
                values.append(json.dumps(mission.get("metadata") or {}, ensure_ascii=False))
            row_placeholders.append(f"({', '.join(['%s'] * len(values))})")
            params.extend(values)

        cursor.execute(
            f"""
            insert into missions ({", ".join(columns)})
            values {", ".join(row_placeholders)}
            on conflict (id) do update set
              {", ".join(updates)}
            """,
            tuple(params),
        )

    def _upsert_mission_definitions_supabase(self, definitions: list[dict[str, Any]]) -> None:
        rows = [
            {
                "id": mission["id"],
                "title": mission["title"],
                "description": mission["description"],
                "type": mission["type"],
                "target_type": mission["target_type"],
                "target_value": mission["target_value"],
                "reward_xp": mission["reward_xp"],
                "reward_coins": mission["reward_coins"],
                "is_active": bool(mission.get("is_active", True)),
                "owner_user_id": mission.get("owner_user_id"),
                "generated_by": mission.get("generated_by"),
                "generated_reason": mission.get("generated_reason"),
                "refresh_cost": int(mission.get("refresh_cost", 0) or 0),
                "refresh_index": int(mission.get("refresh_index", 0) or 0),
                "quest_scope": mission.get("quest_scope"),
                "period_key": mission.get("period_key"),
                "difficulty": mission.get("difficulty"),
                "buddy_reward": mission.get("buddy_reward"),
                "metadata": mission.get("metadata") or {},
            }
            for mission in definitions
        ]
        if rows:
            self._table("missions").upsert(rows).execute()

    def ensure_profile_from_claims(
        self,
        user_id: str,
        *,
        email: str | None = None,
        role: str | None = None,
        display_name: str | None = None,
    ) -> None:
        normalized_user_id = str(user_id).strip()
        normalized_email = str(email or "").strip().lower() or default_profile_email(normalized_user_id)
        normalized_role = str(role or "student").strip().lower() or "student"
        normalized_display_name = str(display_name or "").strip() or default_profile_display_name(normalized_email, normalized_user_id)

        if self.use_postgres:
            existing = postgres_db.fetch_one("select id from profiles where id = %s::uuid", (normalized_user_id,))
            if existing:
                return

            profile_columns = ["id", "email", "display_name", "avatar_url", "role", "password_hash", "created_at", "updated_at"]
            profile_values: list[Any] = [
                normalized_user_id,
                normalized_email,
                normalized_display_name,
                "",
                normalized_role,
                None,
            ]
            profile_placeholders = ["%s::uuid", "%s", "%s", "%s", "%s", "%s", "now()", "now()"]

            if self.postgres_column_exists("profiles", "display_name_updated_at"):
                profile_columns.insert(4, "display_name_updated_at")
                profile_values.insert(4, None)
                profile_placeholders.insert(4, "%s")
            if self.postgres_column_exists("profiles", "is_email_verified"):
                profile_columns.insert(-2, "is_email_verified")
                profile_values.insert(-2, True)
                profile_placeholders.insert(-2, "%s")
            if self.postgres_column_exists("profiles", "email_verified_at"):
                profile_columns.insert(-2, "email_verified_at")
                profile_values.insert(-2, utc_now())
                profile_placeholders.insert(-2, "%s")
            if self.postgres_column_exists("profiles", "status"):
                profile_columns.insert(-2, "status")
                profile_values.insert(-2, "active")
                profile_placeholders.insert(-2, "%s")

            postgres_db.execute(
                f"""
                insert into profiles ({", ".join(profile_columns)})
                values ({", ".join(profile_placeholders)})
                on conflict (id) do nothing
                """,
                tuple(profile_values),
            )
            return

        if self.use_supabase:
            rows = self._table("profiles").select("id").eq("id", normalized_user_id).execute().data
            if rows:
                return
            self._table("profiles").insert(
                {
                    "id": normalized_user_id,
                    "email": normalized_email,
                    "display_name": normalized_display_name,
                    "avatar_url": "",
                    "display_name_updated_at": None,
                    "role": normalized_role,
                    "password_hash": None,
                    "is_email_verified": True,
                    "email_verified_at": utc_now(),
                    "status": "active",
                    "created_at": utc_now(),
                    "updated_at": utc_now(),
                }
            ).execute()
            return

        if normalized_user_id in self._users:
            return
        self._users[normalized_user_id] = {
            "id": normalized_user_id,
            "email": normalized_email,
            "display_name": normalized_display_name,
            "avatar_url": "",
            "display_name_updated_at": None,
            "role": normalized_role,
            "password_hash": None,
            "is_email_verified": True,
            "email_verified_at": utc_now(),
            "status": "active",
            "created_at": utc_now(),
            "updated_at": utc_now(),
        }
        self._users_by_email[normalized_email] = normalized_user_id

    def register_user(self, email: str, password: str, display_name: str | None = None) -> dict[str, Any]:
        email = email.strip().lower()
        if self.use_postgres:
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("select * from profiles where email = %s", (email,))
                    existing = cursor.fetchone()
                    if existing:
                        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
                    profile_columns = ["id", "email", "display_name", "avatar_url", "role", "password_hash", "is_email_verified", "email_verified_at", "status", "created_at", "updated_at"]
                    profile_values: list[Any] = [
                        str(uuid4()),
                        email,
                        display_name or email.split("@")[0],
                        "",
                        "student",
                        hash_password(password),
                        False,
                        None,
                        "pending_verification",
                    ]
                    profile_placeholders = ["%s::uuid", "%s", "%s", "%s", "%s", "%s", "%s", "%s", "%s", "now()", "now()"]
                    if self.postgres_column_exists("profiles", "display_name_updated_at"):
                        profile_columns.insert(4, "display_name_updated_at")
                        profile_values.insert(4, None)
                        profile_placeholders.insert(4, "%s")

                    cursor.execute(
                        f"""
                        insert into profiles ({", ".join(profile_columns)})
                        values ({", ".join(profile_placeholders)})
                        returning *
                        """,
                        tuple(profile_values),
                    )
                    row = cursor.fetchone()
                    self._ensure_user_defaults_postgres(str(row["id"]), cursor)
                connection.commit()
            row = dict(row)
            row["id"] = str(row["id"])
            return row

        if self.use_supabase:
            existing = self._table("profiles").select("*").eq("email", email).execute().data
            if existing:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
            row = {
                "id": str(uuid4()),
                "email": email,
                "display_name": display_name or email.split("@")[0],
                "avatar_url": "",
                "display_name_updated_at": None,
                "role": "student",
                "password_hash": hash_password(password),
                "is_email_verified": False,
                "email_verified_at": None,
                "status": "pending_verification",
                "created_at": utc_now(),
                "updated_at": utc_now(),
            }
            self._table("profiles").insert(row).execute()
            self._table("user_stats").insert({"user_id": row["id"], **NEW_USER_STATS, "last_active_at": utc_now(), "updated_at": utc_now()}).execute()
            self.ensure_user_defaults(row["id"])
            return row

        if email in self._users_by_email:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
        row = {
            "id": str(uuid4()),
            "email": email,
            "display_name": display_name or email.split("@")[0],
            "avatar_url": "",
            "display_name_updated_at": None,
            "role": "student",
            "password_hash": hash_password(password),
            "is_email_verified": False,
            "email_verified_at": None,
            "status": "pending_verification",
            "created_at": utc_now(),
            "updated_at": utc_now(),
        }
        self._users[row["id"]] = row
        self._users_by_email[email] = row["id"]
        self._stats[row["id"]] = {"user_id": row["id"], **deepcopy(NEW_USER_STATS), "last_active_at": utc_now(), "updated_at": utc_now()}
        self.ensure_user_defaults(row["id"])
        return row

    def authenticate_user(self, email: str, password: str) -> dict[str, Any]:
        if self.use_postgres:
            email = email.strip().lower()
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("select * from profiles where email = %s", (email,))
                    user = cursor.fetchone()
                    if not user or not verify_password(password, user.get("password_hash", "")):
                        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
                    user = dict(user)
                    user["id"] = str(user["id"])
                connection.commit()
            return user

        user = self.get_user_by_email(email)
        if not user or not verify_password(password, user.get("password_hash", "")):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
        self.ensure_user_defaults(user["id"])
        return user

    def mark_email_verified(self, user_id: str) -> dict[str, Any]:
        if self.use_postgres:
            row = postgres_db.execute_returning(
                """
                update profiles
                set is_email_verified = true,
                    email_verified_at = now(),
                    status = 'active',
                    updated_at = now()
                where id = %s::uuid
                returning *
                """,
                (user_id,),
            )
            if not row:
                raise HTTPException(status_code=404, detail="User not found")
            row = dict(row)
            row["id"] = str(row["id"])
            return row
        if self.use_supabase:
            fields = {"is_email_verified": True, "email_verified_at": utc_now(), "status": "active", "updated_at": utc_now()}
            self._table("profiles").update(fields).eq("id", user_id).execute()
            return self.get_user(user_id)
        user = self._users[user_id]
        user.update({"is_email_verified": True, "email_verified_at": utc_now(), "status": "active", "updated_at": utc_now()})
        return user

    def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        email = email.strip().lower()
        if self.use_postgres:
            row = postgres_db.fetch_one("select * from profiles where email = %s", (email,))
            if not row:
                return None
            row = dict(row)
            row["id"] = str(row["id"])
            return row
        if self.use_supabase:
            rows = self._table("profiles").select("*").eq("email", email).execute().data
            return rows[0] if rows else None
        user_id = self._users_by_email.get(email)
        return self._users.get(user_id) if user_id else None

    def get_user_by_verification_session(self, verification_session_id: str) -> dict[str, Any] | None:
        otp = self.get_email_verification_otp(verification_session_id)
        if not otp:
            return None
        return self.get_user(str(otp["user_id"]))

    def invalidate_pending_email_otps(self, user_id: str) -> None:
        if self.use_postgres:
            postgres_db.execute(
                """
                update email_verification_otps
                set used_at = coalesce(used_at, now()), updated_at = now()
                where user_id = %s::uuid and used_at is null
                """,
                (user_id,),
            )
            return
        if self.use_supabase:
            self._table("email_verification_otps").update({"used_at": utc_now(), "updated_at": utc_now()}).eq("user_id", user_id).is_("used_at", "null").execute()
            return
        now = utc_now()
        for otp in self._email_verification_otps:
            if str(otp["user_id"]) == str(user_id) and not otp.get("used_at"):
                otp["used_at"] = now
                otp["updated_at"] = now

    def create_email_verification_otp(self, user_id: str, verification_session_id: str, otp_hash: str, expires_at: datetime) -> dict[str, Any]:
        if self.use_postgres:
            row = postgres_db.execute_returning(
                """
                insert into email_verification_otps (id, user_id, verification_session_id, otp_hash, expires_at, attempt_count, last_sent_at, created_at, updated_at)
                values (%s::uuid, %s::uuid, %s::uuid, %s, %s, 0, now(), now(), now())
                returning *
                """,
                (str(uuid4()), user_id, verification_session_id, otp_hash, expires_at),
            )
            return dict(row)
        row = {
            "id": str(uuid4()),
            "user_id": user_id,
            "verification_session_id": verification_session_id,
            "otp_hash": otp_hash,
            "expires_at": expires_at,
            "attempt_count": 0,
            "used_at": None,
            "locked_at": None,
            "last_sent_at": utc_now(),
            "created_at": utc_now(),
            "updated_at": utc_now(),
        }
        if self.use_supabase:
            self._table("email_verification_otps").insert(row).execute()
        else:
            self._email_verification_otps.append(row)
        return row

    def get_email_verification_otp(self, verification_session_id: str) -> dict[str, Any] | None:
        if self.use_postgres:
            row = postgres_db.fetch_one("select * from email_verification_otps where verification_session_id = %s::uuid", (verification_session_id,))
            return dict(row) if row else None
        if self.use_supabase:
            rows = self._table("email_verification_otps").select("*").eq("verification_session_id", verification_session_id).execute().data
            return rows[0] if rows else None
        return next((otp for otp in self._email_verification_otps if str(otp["verification_session_id"]) == str(verification_session_id)), None)

    def get_latest_email_otp_for_user(self, user_id: str) -> dict[str, Any] | None:
        if self.use_postgres:
            row = postgres_db.fetch_one(
                "select * from email_verification_otps where user_id = %s::uuid order by created_at desc limit 1",
                (user_id,),
            )
            return dict(row) if row else None
        if self.use_supabase:
            rows = self._table("email_verification_otps").select("*").eq("user_id", user_id).order("created_at", desc=True).limit(1).execute().data
            return rows[0] if rows else None
        rows = [otp for otp in self._email_verification_otps if str(otp["user_id"]) == str(user_id)]
        return max(rows, key=lambda item: parse_datetime(item["created_at"])) if rows else None

    def update_email_verification_otp(self, verification_session_id: str, patch: dict[str, Any]) -> dict[str, Any] | None:
        patch = {**patch, "updated_at": utc_now()}
        if self.use_postgres:
            allowed = ["attempt_count", "used_at", "locked_at", "otp_hash", "expires_at", "last_sent_at"]
            assignments = [f"{key} = %s" for key in allowed if key in patch]
            params = [patch[key] for key in allowed if key in patch]
            if not assignments:
                return self.get_email_verification_otp(verification_session_id)
            row = postgres_db.execute_returning(
                f"""
                update email_verification_otps
                set {', '.join(assignments)}, updated_at = now()
                where verification_session_id = %s::uuid
                returning *
                """,
                (*params, verification_session_id),
            )
            return dict(row) if row else None
        if self.use_supabase:
            self._table("email_verification_otps").update(patch).eq("verification_session_id", verification_session_id).execute()
            return self.get_email_verification_otp(verification_session_id)
        otp = self.get_email_verification_otp(verification_session_id)
        if otp:
            otp.update(patch)
        return otp

    def count_recent_email_otps_for_user(self, user_id: str, since: datetime) -> int:
        if self.use_postgres:
            row = postgres_db.fetch_one("select count(*) as count from email_verification_otps where user_id = %s::uuid and created_at >= %s", (user_id, since))
            return int(row["count"]) if row else 0
        if self.use_supabase:
            rows = self._table("email_verification_otps").select("id").eq("user_id", user_id).gte("created_at", since.isoformat()).execute().data
            return len(rows)
        return sum(1 for otp in self._email_verification_otps if str(otp["user_id"]) == str(user_id) and parse_datetime(otp["created_at"]) >= since)

    def get_user(self, user_id: str) -> dict[str, Any]:
        if self.use_postgres:
            row = postgres_db.fetch_one("select * from profiles where id = %s::uuid", (user_id,))
            if not row:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
            row = dict(row)
            row["id"] = str(row["id"])
            return row
        if self.use_supabase:
            rows = self._table("profiles").select("*").eq("id", user_id).execute().data
            if not rows:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
            self.ensure_user_defaults(user_id)
            return rows[0]
        if user_id not in self._users:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        self.ensure_user_defaults(user_id)
        return self._users[user_id]

    def update_profile(self, user_id: str, patch: dict[str, Any]) -> dict[str, Any]:
        current_user = self.get_user(user_id)
        fields: dict[str, Any] = {"updated_at": utc_now()}
        current_display_name = current_user.get("display_name") or current_user.get("email", "").split("@")[0]
        requested_display_name = patch.get("displayName") if "displayName" in patch else patch.get("display_name")
        requested_avatar_url = patch.get("avatarUrl") if "avatarUrl" in patch else patch.get("avatar_url")

        if requested_display_name is not None:
            normalized_display_name = normalize_display_name(requested_display_name)
            if normalized_display_name != current_display_name:
                display_name_changed_at = parse_iso_datetime(current_user.get("display_name_updated_at")) if current_user.get("display_name_updated_at") else None
                if display_name_changed_at:
                    next_allowed_at = display_name_changed_at + DISPLAY_NAME_CHANGE_COOLDOWN
                    if next_allowed_at > datetime.now(timezone.utc):
                        cooldown_seconds_remaining = max(1, int((next_allowed_at - datetime.now(timezone.utc)).total_seconds()))
                        cooldown_days_remaining = max(1, int(((next_allowed_at - datetime.now(timezone.utc)).total_seconds() + 86399) // 86400))
                        raise HTTPException(
                            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                            detail={
                                "message": "Bạn chỉ có thể đổi tên 1 lần trong 7 ngày.",
                                "nextDisplayNameChangeAt": next_allowed_at.isoformat(),
                                "next_display_name_change_at": next_allowed_at.isoformat(),
                                "displayNameCooldownDaysRemaining": cooldown_days_remaining,
                                "display_name_cooldown_days_remaining": cooldown_days_remaining,
                                "displayNameCooldownRemaining": cooldown_seconds_remaining,
                                "display_name_cooldown_remaining": cooldown_seconds_remaining,
                            },
                        )
                fields["display_name"] = normalized_display_name
                fields["display_name_updated_at"] = utc_now()

        if requested_avatar_url is not None:
            fields["avatar_url"] = str(requested_avatar_url).strip()

        if self.use_postgres:
            has_avatar_url_column = self.postgres_column_exists("profiles", "avatar_url")
            has_display_name_updated_at_column = self.postgres_column_exists("profiles", "display_name_updated_at")
            assignments = ["display_name = coalesce(%s, display_name)"]
            params: list[Any] = [fields.get("display_name")]

            if has_avatar_url_column:
                assignments.append("avatar_url = coalesce(%s, avatar_url)")
                params.append(fields.get("avatar_url"))
            if has_display_name_updated_at_column:
                assignments.append("display_name_updated_at = coalesce(%s, display_name_updated_at)")
                params.append(fields.get("display_name_updated_at"))

            assignments.append("updated_at = now()")
            params.append(user_id)
            row = postgres_db.execute_returning(
                f"""
                update profiles
                set {", ".join(assignments)}
                where id = %s::uuid
                returning *
                """,
                tuple(params),
            )
            if not row:
                raise HTTPException(status_code=404, detail="User not found")
            row = dict(row)
            row["id"] = str(row["id"])
            return row
        if self.use_supabase:
            self._table("profiles").update(fields).eq("id", user_id).execute()
            return self.get_user(user_id)
        self._users[user_id].update(fields)
        return self._users[user_id]

    def get_stats(self, user_id: str) -> dict[str, Any]:
        cache_key = str(user_id)
        cached = self._stats_cache.get(cache_key)
        if cached and monotonic() - float(cached.get("created_at", 0.0)) < FAST_RESPONSE_CACHE_TTL_SECONDS:
            return deepcopy(cached["value"])
        if self.use_postgres:
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("select * from user_stats where user_id = %s::uuid", (user_id,))
                    row = cursor.fetchone()
                    if not row:
                        self._ensure_user_defaults_postgres(user_id, cursor)
                        cursor.execute("select * from user_stats where user_id = %s::uuid", (user_id,))
                        row = cursor.fetchone()
                        if not row:
                            raise HTTPException(status_code=404, detail="User stats not found")
                connection.commit()

            value = self.normalize_stats_row(dict(row))
            self._stats_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(value)}
            return value
        if self.use_supabase:
            self.ensure_user_defaults(user_id)
            rows = self._table("user_stats").select("*").eq("user_id", user_id).execute().data
            if not rows:
                raise HTTPException(status_code=404, detail="User stats not found")
            value = self.normalize_stats_row(rows[0])
            self._stats_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(value)}
            return value
        self.ensure_user_defaults(user_id)
        value = self.normalize_stats_row(self._stats[user_id])
        self._stats_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(value)}
        return value

    def get_stats_with_daily_check_in(self, user_id: str, reference_at: Any | None = None) -> dict[str, Any]:
        cache_key = str(user_id)
        if reference_at is None:
            cached = self._stats_with_daily_check_in_cache.get(cache_key)
            if cached and monotonic() - float(cached.get("created_at", 0.0)) < FAST_RESPONSE_CACHE_TTL_SECONDS:
                return deepcopy(cached["value"])
        daily_result = self.apply_daily_check_in(user_id, reference_at=reference_at)
        value = {
            "dailyCheckIn": daily_result["dailyCheckIn"],
            "stats": self.normalize_stats_row(daily_result["stats"]),
        }
        if reference_at is None:
            self._stats_with_daily_check_in_cache[cache_key] = {
                "created_at": monotonic(),
                "value": deepcopy(value),
            }
        return value

    def apply_daily_check_in(self, user_id: str, reference_at: Any | None = None) -> dict[str, Any]:
        reference_dt = parse_iso_datetime(reference_at) or datetime.now(timezone.utc)
        self._invalidate_user_caches(user_id)
        if self.use_postgres:
            has_daily_columns = self.postgres_column_exists("user_stats", "streak_count")
            has_streak_control_columns = self.postgres_column_exists("user_stats", "streak_goal")
            has_streak_pricing_columns = self.postgres_column_exists("user_stats", "streak_freeze_purchase_count")
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("select * from user_stats where user_id = %s::uuid for update", (user_id,))
                    row = cursor.fetchone()
                    if not row:
                        self._ensure_user_defaults_postgres_cached(user_id, cursor)
                        cursor.execute("select * from user_stats where user_id = %s::uuid for update", (user_id,))
                        row = cursor.fetchone()
                    if not row:
                        raise HTTPException(status_code=404, detail="User stats not found")
                    current = self.normalize_stats_row(dict(row))
                    if not has_daily_columns:
                        result = self._resolve_legacy_daily_check_in(current, reference_dt)
                        cursor.execute(
                            """
                            update user_stats
                            set coins = %s,
                                streak = %s,
                                last_active_at = %s,
                                updated_at = now()
                            where user_id = %s::uuid
                            """,
                            (
                                result["stats"]["coins"],
                                result["stats"]["streak"],
                                result["stats"].get("last_active_at"),
                                user_id,
                            ),
                        )
                        connection.commit()
                        return result
                    result = self._resolve_daily_check_in(current, reference_dt)
                    next_stats = self.normalize_stats_row(result["stats"])
                    if has_streak_control_columns and has_streak_pricing_columns:
                        cursor.execute(
                            """
                            update user_stats
                            set coins = %s,
                                streak = %s,
                                streak_count = %s,
                                streak_goal = %s,
                                streak_freezes = %s,
                                streak_freeze_purchase_count = %s,
                                streak_freeze_auto_apply = %s,
                                last_streak_date = %s,
                                last_login_reward_date = %s,
                                last_active_at = %s,
                                updated_at = now()
                            where user_id = %s::uuid
                            """,
                            (
                                next_stats["coins"],
                                next_stats["streak"],
                                next_stats["streak_count"],
                                next_stats["streak_goal"],
                                next_stats["streak_freezes"],
                                next_stats["streak_freeze_purchase_count"],
                                next_stats["streak_freeze_auto_apply"],
                                next_stats.get("last_streak_date"),
                                next_stats.get("last_login_reward_date"),
                                next_stats.get("last_active_at"),
                                user_id,
                            ),
                        )
                    elif has_streak_control_columns:
                        cursor.execute(
                            """
                            update user_stats
                            set coins = %s,
                                streak = %s,
                                streak_count = %s,
                                streak_goal = %s,
                                streak_freezes = %s,
                                streak_freeze_auto_apply = %s,
                                last_streak_date = %s,
                                last_login_reward_date = %s,
                                last_active_at = %s,
                                updated_at = now()
                            where user_id = %s::uuid
                            """,
                            (
                                next_stats["coins"],
                                next_stats["streak"],
                                next_stats["streak_count"],
                                next_stats["streak_goal"],
                                next_stats["streak_freezes"],
                                next_stats["streak_freeze_auto_apply"],
                                next_stats.get("last_streak_date"),
                                next_stats.get("last_login_reward_date"),
                                next_stats.get("last_active_at"),
                                user_id,
                            ),
                        )
                    else:
                        cursor.execute(
                            """
                            update user_stats
                            set coins = %s,
                                streak = %s,
                                streak_count = %s,
                                last_streak_date = %s,
                                last_login_reward_date = %s,
                                last_active_at = %s,
                                updated_at = now()
                            where user_id = %s::uuid
                            """,
                            (
                                next_stats["coins"],
                                next_stats["streak"],
                                next_stats["streak_count"],
                                next_stats.get("last_streak_date"),
                                next_stats.get("last_login_reward_date"),
                                next_stats.get("last_active_at"),
                                user_id,
                            ),
                        )
                connection.commit()
            return result
        if self.use_supabase:
            self.ensure_user_defaults(user_id)
            rows = self._table("user_stats").select("*").eq("user_id", user_id).execute().data
            current = self.normalize_stats_row(rows[0]) if rows else self.normalize_stats_row({"user_id": user_id, **deepcopy(NEW_USER_STATS), "last_active_at": utc_now()})
            result = self._resolve_daily_check_in(current, reference_dt)
            self._table("user_stats").update(result["stats"]).eq("user_id", user_id).execute()
            return result
        self.ensure_user_defaults(user_id)
        current = self.normalize_stats_row(self._stats[user_id])
        result = self._resolve_daily_check_in(current, reference_dt)
        self._stats[user_id] = result["stats"]
        return result

    def _resolve_daily_check_in(self, stats: dict[str, Any], reference_dt: datetime) -> dict[str, Any]:
        normalized_stats = self.normalize_stats_row(stats)
        today = reference_dt.date()
        today_iso = today.isoformat()
        last_streak_date = parse_iso_date(normalized_stats.get("last_streak_date"))
        last_reward_date = parse_iso_date(normalized_stats.get("last_login_reward_date"))
        current_streak = max(0, int(normalized_stats.get("streak_count", normalized_stats.get("streak", 0)) or 0))
        streak_goal = int(normalized_stats.get("streak_goal", 7) or 7)
        streak_freezes = max(0, int(normalized_stats.get("streak_freezes", 0) or 0))
        streak_freeze_purchase_count = max(0, int(normalized_stats.get("streak_freeze_purchase_count", 0) or 0))
        streak_freeze_auto_apply = bool(normalized_stats.get("streak_freeze_auto_apply", True))
        already_checked_in_today = last_streak_date == today
        awarded = False
        reward = 0
        next_streak = current_streak
        freeze_used = False
        next_freezes = streak_freezes

        if already_checked_in_today:
            next_streak = current_streak if current_streak > 0 else 1
        else:
            if last_streak_date == today - timedelta(days=1):
                next_streak = max(1, current_streak) + 1
            elif last_streak_date == today - timedelta(days=2) and streak_freeze_auto_apply and streak_freezes > 0:
                next_streak = max(1, current_streak) + 1
                next_freezes = max(0, streak_freezes - 1)
                freeze_used = True
            else:
                next_streak = 1
            if last_reward_date != today:
                awarded = True
                reward = STREAK_DAILY_COIN_REWARD

        next_stats = self.normalize_stats_row(
            {
                **normalized_stats,
                "coins": int(normalized_stats.get("coins", 0) or 0) + reward,
                "streak": next_streak,
                "streak_count": next_streak,
                "streak_goal": streak_goal,
                "streak_freezes": next_freezes,
                "streak_freeze_purchase_count": streak_freeze_purchase_count,
                "streak_freeze_auto_apply": streak_freeze_auto_apply,
                "last_streak_date": today_iso if not already_checked_in_today else iso_date_string(normalized_stats.get("last_streak_date")) or today_iso,
                "last_login_reward_date": today_iso if awarded else iso_date_string(normalized_stats.get("last_login_reward_date")),
                "last_active_at": reference_dt.isoformat(),
            },
        )

        return {
            "dailyCheckIn": {
                "alreadyCheckedInToday": already_checked_in_today,
                "awarded": awarded,
                "checkedInDate": today_iso,
                "reward": reward,
                "streakCount": next_streak,
                "streakFreezeUsed": freeze_used,
                "remainingFreezes": next_freezes,
                "streakGoal": streak_goal,
                "goalReached": next_streak >= streak_goal,
                "shouldNotify": awarded or freeze_used,
            },
            "stats": next_stats,
        }

    def _resolve_legacy_daily_check_in(self, stats: dict[str, Any], reference_dt: datetime) -> dict[str, Any]:
        normalized_stats = self.normalize_stats_row(stats)
        today = reference_dt.date()
        previous_active_at = parse_iso_datetime(normalized_stats.get("last_active_at"))
        previous_day = previous_active_at.date() if previous_active_at else None
        already_checked_in_today = previous_day == today
        current_streak = max(0, int(normalized_stats.get("streak", 0) or 0))
        reward = 0
        awarded = False

        if already_checked_in_today:
          next_streak = current_streak if current_streak > 0 else 1
        elif previous_day == today - timedelta(days=1):
          next_streak = max(1, current_streak) + 1
          reward = STREAK_DAILY_COIN_REWARD
          awarded = True
        else:
          next_streak = 1
          reward = STREAK_DAILY_COIN_REWARD
          awarded = True

        next_stats = self.normalize_stats_row(
            {
                **normalized_stats,
                "coins": int(normalized_stats.get("coins", 0) or 0) + reward,
                "streak": next_streak,
                "last_active_at": reference_dt.isoformat(),
            },
        )
        return {
            "dailyCheckIn": {
                "alreadyCheckedInToday": already_checked_in_today,
                "awarded": awarded,
                "checkedInDate": today.isoformat(),
                "reward": reward,
                "streakCount": next_streak,
            },
            "stats": next_stats,
        }

    def update_stats(self, user_id: str, patch: dict[str, Any]) -> dict[str, Any]:
        current = self.get_stats(user_id)
        normalized_patch = dict(patch)
        if "streak" in normalized_patch and "streak_count" not in normalized_patch:
            normalized_patch["streak_count"] = normalized_patch["streak"]
        if "streak_count" in normalized_patch and "streak" not in normalized_patch:
            normalized_patch["streak"] = normalized_patch["streak_count"]
        next_row = self.normalize_stats_row({**current, **normalized_patch, "updated_at": utc_now()})
        self._invalidate_user_caches(user_id)
        if self.use_postgres:
            allowed = {
                "level",
                "xp",
                "coins",
                "streak",
                "total_quizzes",
                "total_correct_answers",
                "total_study_minutes",
                "last_active_at",
            }
            if self.postgres_column_exists("user_stats", "streak_count"):
                allowed.update({"streak_count", "last_streak_date", "last_login_reward_date"})
            if self.postgres_column_exists("user_stats", "streak_goal"):
                allowed.update({"streak_goal", "streak_freezes", "streak_freeze_auto_apply"})
            if self.postgres_column_exists("user_stats", "streak_freeze_purchase_count"):
                allowed.add("streak_freeze_purchase_count")
            assignments = [f"{key} = %s" for key in next_row if key in allowed]
            params = [next_row[key] for key in next_row if key in allowed]
            if assignments:
                postgres_db.execute(
                    f"update user_stats set {', '.join(assignments)}, updated_at = now() where user_id = %s::uuid",
                    (*params, user_id),
                )
            return self.get_stats(user_id)
        if self.use_supabase:
            self._table("user_stats").update(next_row).eq("user_id", user_id).execute()
        else:
            self._stats[user_id] = next_row
        return next_row

    def normalize_stats_row(self, row: dict[str, Any]) -> dict[str, Any]:
        next_row = dict(row)
        next_row["xp"] = max(0, int(next_row.get("xp", 0) or 0))
        next_row["coins"] = max(0, int(next_row.get("coins", 0) or 0))
        streak_count = max(0, int(next_row.get("streak_count", next_row.get("streak", 0)) or 0))
        streak_goal = int(next_row.get("streak_goal", 7) or 7)
        if streak_goal not in STREAK_GOAL_OPTIONS:
            streak_goal = 7
        next_row["streak_count"] = streak_count
        next_row["streak"] = streak_count
        next_row["streak_goal"] = streak_goal
        next_row["streak_freezes"] = min(STREAK_FREEZE_MAX, max(0, int(next_row.get("streak_freezes", 0) or 0)))
        next_row["streak_freeze_purchase_count"] = max(0, int(next_row.get("streak_freeze_purchase_count", 0) or 0))
        next_row["streak_freeze_auto_apply"] = bool(next_row.get("streak_freeze_auto_apply", True))
        next_row["last_streak_date"] = iso_date_string(next_row.get("last_streak_date"))
        next_row["last_login_reward_date"] = iso_date_string(next_row.get("last_login_reward_date"))
        progress = resolve_level_progress(next_row["xp"])
        next_row["level"] = progress["level"]
        return next_row

    def update_streak_settings(self, user_id: str, goal_days: int | None = None, auto_apply: bool | None = None) -> dict[str, Any]:
        if self.use_postgres and not self.postgres_column_exists("user_stats", "streak_goal"):
            raise HTTPException(status_code=503, detail="Streak controls are not ready. Run migration 008_streak_controls.sql first.")
        patch: dict[str, Any] = {}
        if goal_days is not None:
            normalized_goal = int(goal_days)
            if normalized_goal not in STREAK_GOAL_OPTIONS:
                raise HTTPException(status_code=400, detail="Unsupported streak goal")
            patch["streak_goal"] = normalized_goal
        if auto_apply is not None:
            patch["streak_freeze_auto_apply"] = bool(auto_apply)
        if not patch:
            return self.format_stats_for_ui(self.get_stats(user_id))
        return self.format_stats_for_ui(self.update_stats(user_id, patch))

    def purchase_streak_freeze(self, user_id: str) -> dict[str, Any]:
        if self.use_postgres and not self.postgres_column_exists("user_stats", "streak_goal"):
            raise HTTPException(status_code=503, detail="Streak controls are not ready. Run migration 008_streak_controls.sql first.")
        if self.use_postgres and not self.postgres_column_exists("user_stats", "streak_freeze_purchase_count"):
            raise HTTPException(status_code=503, detail="Streak pricing is not ready. Run migration 009_streak_freeze_pricing.sql first.")
        stats = self.get_stats(user_id)
        current_freezes = max(0, int(stats.get("streak_freezes", 0) or 0))
        purchase_count = max(0, int(stats.get("streak_freeze_purchase_count", 0) or 0))
        next_cost = streak_freeze_cost(purchase_count)
        if current_freezes >= STREAK_FREEZE_MAX:
            raise HTTPException(status_code=400, detail="Maximum streak freezes reached")
        current_coins = max(0, int(stats.get("coins", 0) or 0))
        if current_coins < next_cost:
            raise HTTPException(status_code=400, detail="Not enough coins")
        updated = self.update_stats(
            user_id,
            {
                "coins": current_coins - next_cost,
                "streak_freezes": current_freezes + 1,
                "streak_freeze_purchase_count": purchase_count + 1,
            },
        )
        return self.format_stats_for_ui(updated)

    def sync_streak_for_reference(self, user_id: str, stats: dict[str, Any], reference_at: Any | None = None) -> dict[str, Any]:
        resolved_streak = resolve_streak_at_reference(stats.get("streak", 0), stats.get("last_active_at"), reference_at or utc_now())
        if resolved_streak == stats.get("streak", 0):
            return stats

        patch = {"streak": resolved_streak}
        if self.use_postgres:
            postgres_db.execute(
                "update user_stats set streak = %s, updated_at = now() where user_id = %s::uuid",
                (resolved_streak, user_id),
            )
            refreshed = postgres_db.fetch_one("select * from user_stats where user_id = %s::uuid", (user_id,))
            return self.normalize_stats_row(dict(refreshed)) if refreshed else self.normalize_stats_row({**stats, **patch})
        if self.use_supabase:
            self._table("user_stats").update(patch).eq("user_id", user_id).execute()
            return self.normalize_stats_row({**stats, **patch})

        self._stats[user_id] = {**self._stats[user_id], **patch, "updated_at": utc_now()}
        return self.normalize_stats_row(self._stats[user_id])

    def _ensure_user_defaults_postgres(self, user_id: str, cursor: Any) -> None:
        cursor.execute(
            """
            insert into user_stats (user_id, level, xp, coins, streak, total_quizzes, total_correct_answers, total_study_minutes, last_active_at, updated_at)
            values (%s::uuid, %s, %s, %s, %s, %s, %s, %s, now(), now())
            on conflict (user_id) do nothing
            """,
            (
                user_id,
                NEW_USER_STATS["level"],
                NEW_USER_STATS["xp"],
                NEW_USER_STATS["coins"],
                NEW_USER_STATS["streak"],
                NEW_USER_STATS["total_quizzes"],
                NEW_USER_STATS["total_correct_answers"],
                NEW_USER_STATS["total_study_minutes"],
            ),
        )
        cursor.execute(
            """
            insert into user_companion_settings (user_id, active_buddy_id, equipped_model_id, room_background_id, buddy_3d_enabled, updated_at)
            values (%s::uuid, %s, null, %s, false, now())
            on conflict (user_id) do nothing
            """,
            (user_id, "miu", "cozy-night"),
        )
        buddy_rows = [(user_id, buddy["id"], buddy["id"] == "miu", 0, 0) for buddy in BUDDIES]
        if buddy_rows:
            values_sql = ", ".join(["(%s::uuid, %s, %s, %s, %s, now(), now())"] * len(buddy_rows))
            params = tuple(value for row in buddy_rows for value in row)
            cursor.execute(
                f"""
                insert into user_buddies (user_id, buddy_id, is_selected, level, xp, created_at, updated_at)
                values {values_sql}
                on conflict (user_id, buddy_id) do nothing
                """,
                params,
            )
            if self.postgres_table_exists("user_buddy_states"):
                buddy_state_rows = []
                for buddy in BUDDIES:
                    state = default_buddy_state(buddy)
                    buddy_state_rows.append((user_id, buddy["id"], state["joy"], state["energy"], state["focus"], state["mood"]))
                values_sql = ", ".join(["(%s::uuid, %s, %s, %s, %s, %s, now())"] * len(buddy_state_rows))
                params = tuple(value for row in buddy_state_rows for value in row)
                cursor.execute(
                    f"""
                    insert into user_buddy_states (user_id, buddy_id, joy, energy, focus, mood, updated_at)
                    values {values_sql}
                    on conflict (user_id, buddy_id) do nothing
                    """,
                    params,
                )
        if self.postgres_table_exists("user_unlocked_room_backgrounds"):
            cursor.execute(
                """
                insert into user_unlocked_room_backgrounds (user_id, background_id, unlocked_at)
                values (%s::uuid, %s, now())
                on conflict (user_id, background_id) do nothing
                """,
                (user_id, "cozy-night"),
            )

        cursor.execute("select mission_id, date_scope from user_missions where user_id = %s::uuid", (user_id,))
        existing_keys = {(row["mission_id"], row.get("date_scope")) for row in cursor.fetchall()}
        rows_to_insert = []
        for mission in self._mission_definitions(user_id, include_dynamic=True):
            date_scope = mission_scope_for_type(mission["type"])
            if (mission["id"], date_scope) not in existing_keys:
                rows_to_insert.append((str(uuid4()), user_id, mission["id"], date_scope))
        if rows_to_insert:
            values_sql = ", ".join(["(%s::uuid, %s::uuid, %s, 0, false, false, %s, now(), now())"] * len(rows_to_insert))
            params = tuple(value for row in rows_to_insert for value in row)
            cursor.execute(
                f"""
                insert into user_missions (id, user_id, mission_id, progress, is_completed, is_claimed, date_scope, created_at, updated_at)
                values {values_sql}
                on conflict (user_id, mission_id, date_scope) do nothing
                """,
                params,
            )

    def ensure_user_defaults(self, user_id: str) -> None:
        if self.use_postgres:
            if str(user_id) in self._ensured_default_users:
                return
            self.ensure_profile_from_claims(user_id)
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    self._ensure_user_defaults_postgres_cached(user_id, cursor)
                connection.commit()
            self._mark_user_defaults_ensured(user_id)
            return

        if self.use_supabase:
            self.ensure_profile_from_claims(user_id)
            stats = self._table("user_stats").select("user_id").eq("user_id", user_id).execute().data
            if not stats:
                self._table("user_stats").insert({"user_id": user_id, **NEW_USER_STATS, "last_active_at": utc_now(), "updated_at": utc_now()}).execute()
            settings = self._table("user_companion_settings").select("user_id").eq("user_id", user_id).execute().data
            if not settings:
                self._table("user_companion_settings").insert({
                    "user_id": user_id,
                    "active_buddy_id": "miu",
                    "equipped_model_id": None,
                    "room_background_id": "cozy-night",
                    "buddy_3d_enabled": False,
                    "updated_at": utc_now(),
                }).execute()
            return

        self.ensure_profile_from_claims(user_id)
        self._stats.setdefault(user_id, {"user_id": user_id, **deepcopy(NEW_USER_STATS), "last_active_at": utc_now(), "updated_at": utc_now()})
        self._settings.setdefault(
            user_id,
            {
                "user_id": user_id,
                "active_buddy_id": "miu",
                "equipped_model_id": None,
                "room_background_id": "cozy-night",
                "buddy_3d_enabled": False,
                "updated_at": utc_now(),
            },
        )
        if user_id not in self._user_buddies:
            self._user_buddies[user_id] = [
                {"id": str(uuid4()), "user_id": user_id, "buddy_id": buddy["id"], "is_selected": buddy["id"] == "miu", "level": 0, "xp": 0, "created_at": utc_now(), "updated_at": utc_now()}
                for buddy in BUDDIES
            ]
        self._buddy_states.setdefault(
            user_id,
            {
                buddy["id"]: {**default_buddy_state(buddy), "user_id": user_id, "buddy_id": buddy["id"], "updated_at": utc_now()}
                for buddy in BUDDIES
            },
        )
        self._unlocked_models.setdefault(user_id, set())
        self._unlocked_backgrounds.setdefault(user_id, set())
        self._user_missions.setdefault(user_id, [])
        self._user_achievements.setdefault(user_id, [])
        self.ensure_mission_rows(user_id)

    def list_buddies(self) -> list[dict[str, Any]]:
        if self.use_postgres:
            if self._buddies_cache is not None:
                return deepcopy(self._buddies_cache)
            rows = postgres_db.fetch_all("select * from buddies where is_active = true order by created_at, id")
            self._buddies_cache = [dict(row) for row in rows] or deepcopy(BUDDIES)
            return deepcopy(self._buddies_cache)
        if self.use_supabase:
            rows = self._table("buddies").select("*").eq("is_active", True).execute().data
            return rows or BUDDIES
        return deepcopy(BUDDIES)

    def get_settings(self, user_id: str) -> dict[str, Any]:
        if self.use_postgres:
            row = postgres_db.fetch_one("select * from user_companion_settings where user_id = %s::uuid", (user_id,))
            if not row:
                self.ensure_user_defaults(user_id)
                row = postgres_db.fetch_one("select * from user_companion_settings where user_id = %s::uuid", (user_id,))
            if not row:
                raise HTTPException(status_code=404, detail="Companion settings not found")
            return dict(row)
        if self.use_supabase:
            rows = self._table("user_companion_settings").select("*").eq("user_id", user_id).execute().data
            return rows[0]
        return self._settings[user_id]

    def update_settings(self, user_id: str, patch: dict[str, Any]) -> dict[str, Any]:
        self._invalidate_user_caches(user_id)
        if self.use_postgres:
            allowed = {"active_buddy_id", "equipped_model_id", "room_background_id", "buddy_3d_enabled"}
            assignments = [f"{key} = %s" for key in patch if key in allowed]
            params = [patch[key] for key in patch if key in allowed]
            if assignments:
                row = postgres_db.execute_returning(
                    f"update user_companion_settings set {', '.join(assignments)}, updated_at = now() where user_id = %s::uuid returning *",
                    (*params, user_id),
                )
                if row:
                    return dict(row)
            return self.get_settings(user_id)
        current = self.get_settings(user_id)
        next_row = {**current, **patch, "updated_at": utc_now()}
        if self.use_supabase:
            self._table("user_companion_settings").update(next_row).eq("user_id", user_id).execute()
        else:
            self._settings[user_id] = next_row
        return next_row

    def set_active_buddy(self, user_id: str, buddy_id: str) -> dict[str, Any]:
        if not any(buddy["id"] == buddy_id for buddy in self.list_buddies()):
            raise HTTPException(status_code=404, detail="Buddy not found")
        self._invalidate_user_caches(user_id)
        if self.use_postgres:
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        update user_companion_settings
                        set active_buddy_id = %s,
                            buddy_3d_enabled = false,
                            updated_at = now()
                        where user_id = %s::uuid
                        returning *
                        """,
                        (buddy_id, user_id),
                    )
                    settings = cursor.fetchone()
                    cursor.execute(
                        "update user_buddies set is_selected = (buddy_id = %s), updated_at = now() where user_id = %s::uuid",
                        (buddy_id, user_id),
                    )
                connection.commit()
            return dict(settings)
        settings = self.update_settings(user_id, {"active_buddy_id": buddy_id, "buddy_3d_enabled": False})
        if not self.use_supabase:
            for row in self._user_buddies[user_id]:
                row["is_selected"] = row["buddy_id"] == buddy_id
        return settings

    def active_buddy(self, user_id: str) -> dict[str, Any]:
        settings = self.get_settings(user_id)
        return self.active_buddy_from_settings(user_id, settings)

    def active_buddy_from_settings(self, user_id: str, settings: dict[str, Any]) -> dict[str, Any]:
        buddies = self.list_buddies()
        buddy = next((item for item in buddies if item["id"] == settings.get("active_buddy_id")), buddies[0])
        return self.enrich_buddy(user_id, buddy)

    def get_buddy_state(self, user_id: str, buddy_id: str) -> dict[str, Any]:
        buddy = next((item for item in self.list_buddies() if item["id"] == buddy_id), None)
        fallback = {
            **default_buddy_state(buddy),
            "user_id": user_id,
            "buddy_id": buddy_id,
            "updated_at": utc_now(),
        }
        if self.use_postgres:
            if not self.postgres_table_exists("user_buddy_states"):
                return fallback
            try:
                row = postgres_db.fetch_one(
                    "select * from user_buddy_states where user_id = %s::uuid and buddy_id = %s",
                    (user_id, buddy_id),
                )
            except UndefinedTable:
                self._postgres_table_exists_cache["user_buddy_states"] = False
                return fallback
            return {**fallback, **(dict(row) if row else {})}
        if self.use_supabase:
            rows = self._table("user_buddy_states").select("*").eq("user_id", user_id).eq("buddy_id", buddy_id).execute().data
            return {**fallback, **(rows[0] if rows else {})}
        self.ensure_user_defaults(user_id)
        return {**fallback, **self._buddy_states[user_id].get(buddy_id, {})}

    def update_buddy_state(self, user_id: str, buddy_id: str, patch: dict[str, Any]) -> dict[str, Any]:
        current = self.get_buddy_state(user_id, buddy_id)
        next_row = {
            **current,
            **patch,
            "joy": clamp(int(patch.get("joy", current.get("joy", 84)))),
            "energy": clamp(int(patch.get("energy", current.get("energy", 76)))),
            "focus": clamp(int(patch.get("focus", current.get("focus", 68)))),
            "updated_at": utc_now(),
        }
        next_row["mood"] = patch.get("mood") or resolve_buddy_mood(next_row["joy"], next_row["energy"], next_row["focus"])
        if self.use_postgres:
            if not self.postgres_table_exists("user_buddy_states"):
                return next_row
            try:
                postgres_db.execute(
                    """
                    insert into user_buddy_states (user_id, buddy_id, joy, energy, focus, mood, updated_at)
                    values (%s::uuid, %s, %s, %s, %s, %s, now())
                    on conflict (user_id, buddy_id)
                    do update set
                        joy = excluded.joy,
                        energy = excluded.energy,
                        focus = excluded.focus,
                        mood = excluded.mood,
                        updated_at = now()
                    """,
                    (user_id, buddy_id, next_row["joy"], next_row["energy"], next_row["focus"], next_row["mood"]),
                )
            except UndefinedTable:
                self._postgres_table_exists_cache["user_buddy_states"] = False
                return next_row
            return self.get_buddy_state(user_id, buddy_id)
        if self.use_supabase:
            self._table("user_buddy_states").upsert(next_row).execute()
            return next_row
        self.ensure_user_defaults(user_id)
        self._buddy_states[user_id][buddy_id] = next_row
        return next_row

    def update_buddy_progress(self, user_id: str, buddy_id: str, xp_delta: int) -> dict[str, Any]:
        safe_delta = max(0, int(xp_delta))
        if self.use_postgres:
            postgres_db.execute(
                "update user_buddies set xp = xp + %s, updated_at = now() where user_id = %s::uuid and buddy_id = %s",
                (safe_delta, user_id, buddy_id),
            )
            row = postgres_db.fetch_one(
                "select * from user_buddies where user_id = %s::uuid and buddy_id = %s",
                (user_id, buddy_id),
            )
            if not row:
                raise HTTPException(status_code=404, detail="Buddy progress not found")
            progress = resolve_level_progress(dict(row).get("xp", 0))
            postgres_db.execute(
                "update user_buddies set level = %s, updated_at = now() where user_id = %s::uuid and buddy_id = %s",
                (progress["level"], user_id, buddy_id),
            )
            row = postgres_db.fetch_one(
                "select * from user_buddies where user_id = %s::uuid and buddy_id = %s",
                (user_id, buddy_id),
            )
            return dict(row)
        self.ensure_user_defaults(user_id)
        row = next((item for item in self._user_buddies[user_id] if item["buddy_id"] == buddy_id), None)
        if not row:
            raise HTTPException(status_code=404, detail="Buddy progress not found")
        row["xp"] = max(0, int(row.get("xp", 0) or 0) + safe_delta)
        row["level"] = resolve_level_progress(row["xp"])["level"]
        row["updated_at"] = utc_now()
        return row

    def gamification_rules(self) -> dict[str, Any]:
        return {
            "levels": {
                "baseXp": 120,
                "perLevelStep": 55,
                "formula": "next_level_xp = 120 + (level - 1) * 55",
            },
            "streaks": {
                "sameDay": "Giữ nguyên streak",
                "nextDay": "Tăng streak thêm 1",
                "missedDay": "Reset về 0, đăng nhập lại sẽ bắt đầu từ 1",
            },
            "miniQuizRewards": {
                "beginner": {"joy": 3, "energy": 2, "focus": 1},
                "intermediate": {"joy": 5, "energy": 3, "focus": 3},
                "advanced": {"joy": 8, "energy": 4, "focus": 6},
            },
        }

    def calculate_buddy_reward(
        self,
        *,
        activity_type: str,
        difficulty: str = "beginner",
        total_questions: int = 1,
        correct_answers: int = 0,
        duration_seconds: int | None = None,
    ) -> dict[str, Any]:
        difficulty_key = difficulty if difficulty in {"beginner", "intermediate", "advanced"} else "beginner"
        bases = {
            "beginner": {"joy": 3, "energy": 2, "focus": 1, "buddy_xp": 14},
            "intermediate": {"joy": 5, "energy": 3, "focus": 3, "buddy_xp": 24},
            "advanced": {"joy": 8, "energy": 4, "focus": 6, "buddy_xp": 36},
        }
        if activity_type == "break_return":
            return {
                "joy": 2,
                "energy": 4,
                "focus": 2,
                "buddyXp": 8,
                "message": "Bạn quay lại đúng nhịp nên Buddy hồi năng lượng và vui lên rõ rệt.",
                "source": "break_return",
            }
        base = dict(bases[difficulty_key])
        accuracy = 0 if total_questions <= 0 else correct_answers / total_questions
        question_bonus = max(0, min(total_questions, 3) - 1)
        base["joy"] += question_bonus
        base["focus"] += question_bonus
        base["buddy_xp"] += question_bonus * 6
        if accuracy >= 1:
            base["joy"] += 3
            base["focus"] += 2
            base["buddy_xp"] += 10
        elif accuracy >= 0.67:
            base["joy"] += 2
            base["focus"] += 1
            base["buddy_xp"] += 6
        elif accuracy > 0:
            base["joy"] += 1
            base["buddy_xp"] += 3
        if duration_seconds is not None and duration_seconds <= 90 and accuracy >= 0.67:
            base["joy"] += 1
            base["focus"] += 2
            base["buddy_xp"] += 4
        return {
            "joy": base["joy"],
            "energy": base["energy"],
            "focus": base["focus"],
            "buddyXp": base["buddy_xp"],
            "message": "Buddy vừa nhận được một reward thật từ mini quiz của bạn.",
            "source": "mini_quiz",
        }

    def apply_buddy_reward(
        self,
        user_id: str,
        *,
        activity_type: str,
        difficulty: str = "beginner",
        total_questions: int = 1,
        correct_answers: int = 0,
        duration_seconds: int | None = None,
    ) -> dict[str, Any]:
        settings = self.get_settings(user_id)
        buddy_id = settings.get("active_buddy_id") or "miu"
        current_state = self.get_buddy_state(user_id, buddy_id)
        reward = self.calculate_buddy_reward(
            activity_type=activity_type,
            difficulty=difficulty,
            total_questions=total_questions,
            correct_answers=correct_answers,
            duration_seconds=duration_seconds,
        )
        next_state = self.update_buddy_state(
            user_id,
            buddy_id,
            {
                "joy": current_state["joy"] + reward["joy"],
                "energy": current_state["energy"] + reward["energy"],
                "focus": current_state["focus"] + reward["focus"],
            },
        )
        buddy_progress = self.update_buddy_progress(user_id, buddy_id, reward["buddyXp"])
        updated_stats = self.update_stats(user_id, {"last_active_at": utc_now()})
        active_buddy = self.active_buddy(user_id)
        return {
            "activeBuddy": active_buddy,
            "buddyProgress": {
                "level": buddy_progress.get("level", active_buddy.get("level")),
                "totalXp": buddy_progress.get("xp", active_buddy.get("totalXp", 0)),
            },
            "buddyStats": next_state,
            "gamification": self.gamification_rules(),
            "reward": reward,
            "userStats": self.format_stats_for_ui(updated_stats),
        }

    def list_buddies_for_user(self, user_id: str) -> list[dict[str, Any]]:
        buddies = self.list_buddies()
        if self.use_postgres:
            rows = postgres_db.fetch_all("select * from user_buddies where user_id = %s::uuid", (user_id,))
            by_buddy_id = {row["buddy_id"]: dict(row) for row in rows}
            return [self.enrich_buddy(user_id, buddy, by_buddy_id.get(buddy["id"])) for buddy in buddies]
        return [self.enrich_buddy(user_id, buddy) for buddy in buddies]

    def enrich_buddy(self, user_id: str, buddy: dict[str, Any], user_buddy: dict[str, Any] | None = None) -> dict[str, Any]:
        if self.use_postgres:
            if user_buddy is None:
                user_buddy = postgres_db.fetch_one(
                    "select * from user_buddies where user_id = %s::uuid and buddy_id = %s",
                    (user_id, buddy["id"]),
                )
        elif not self.use_supabase:
            user_buddy = next((row for row in self._user_buddies.get(user_id, []) if row["buddy_id"] == buddy["id"]), None)
        buddy_state = self.get_buddy_state(user_id, buddy["id"])
        buddy_progress = resolve_level_progress((user_buddy or {}).get("xp", 0))
        return {
            **buddy,
            "fallbackImage": buddy.get("fallbackImage") or buddy.get("avatar_url"),
            "mood": buddy_state.get("mood") or buddy.get("mood") or buddy.get("default_mood", "idle"),
            "level": buddy_progress["level"],
            "xp": buddy_progress["xp_into_level"],
            "totalXp": buddy_progress["total_xp"],
            "nextLevelXp": buddy_progress["next_level_xp"],
            "energy": buddy_state.get("energy", 76),
            "focus": buddy_state.get("focus", 68),
            "motivation": buddy_state.get("joy", 84),
            "quote": "Bạn đang tiến bộ tốt, làm thêm một quiz nữa nhé!",
        }

    def list_missions(self, user_id: str, mission_type: str | None = None) -> list[dict[str, Any]]:
        mission_cache_key = f"{user_id}:{mission_type or 'all'}:{today_scope()}:{week_scope()}"
        cached = self._missions_cache.get(mission_cache_key)
        if cached and monotonic() - float(cached.get("created_at", 0.0)) < FAST_RESPONSE_CACHE_TTL_SECONDS:
            return deepcopy(cached["value"])
        try:
            if self.use_postgres:
                ensure_key = f"{user_id}:{today_scope()}:{week_scope()}"
                if ensure_key not in self._ensured_mission_rows_keys:
                    expected_scopes = {today_scope(), week_scope()}
                    existing_scopes = {
                        str(row.get("date_scope") or "")
                        for row in postgres_db.fetch_all(
                            """
                            select distinct date_scope
                            from user_missions
                            where user_id = %s::uuid
                              and date_scope = any(%s)
                            """,
                            (user_id, list(expected_scopes)),
                        )
                    }
                    if expected_scopes.issubset(existing_scopes):
                        self._ensured_mission_rows_keys.add(ensure_key)
                    else:
                        self.ensure_mission_rows(user_id)
            else:
                self.ensure_mission_rows(user_id)
            self.sync_stat_based_missions(user_id)
            value = [self.format_mission(mission, row) for mission, row in self._visible_mission_items(user_id, mission_type)]
        except Exception:
            logger.exception("list_missions_failed", extra={"user_id": user_id, "mission_type": mission_type})
            return []
        self._missions_cache[mission_cache_key] = {"created_at": monotonic(), "value": deepcopy(value)}
        return value

    def _mission_rows(self, user_id: str) -> list[dict[str, Any]]:
        if self.use_postgres:
            return [dict(row) for row in postgres_db.fetch_all("select * from user_missions where user_id = %s::uuid", (user_id,))]
        if self.use_supabase:
            return self._table("user_missions").select("*").eq("user_id", user_id).execute().data
        return self._user_missions[user_id]

    def _mission_row_is_visible(self, row: dict[str, Any]) -> bool:
        visible = bool(row.get("is_visible", True))
        preserved_completed = bool(row.get("is_completed")) and not bool(row.get("is_claimed"))
        return visible or preserved_completed

    def _retire_broken_generated_mission(self, mission_id: str, user_id: str | None = None) -> None:
        if self.use_postgres:
            if self.postgres_column_exists("missions", "generated_by"):
                postgres_db.execute(
                    """
                    update missions
                    set is_active = false
                    where id = %s
                      and generated_by is not null
                    """,
                    (mission_id,),
                )
            if user_id:
                postgres_db.execute(
                    """
                    update user_missions
                    set is_visible = false,
                        updated_at = now()
                    where user_id = %s::uuid
                      and mission_id = %s
                    """,
                    (user_id, mission_id),
                )
            return
        if self.use_supabase:
            self._table("missions").update({"is_active": False}).eq("id", mission_id).not_.is_("generated_by", "null").execute()
            if user_id:
                self._table("user_missions").update({"is_visible": False, "updated_at": utc_now()}).eq("user_id", user_id).eq("mission_id", mission_id).execute()
            return
        for mission in self._custom_missions.get(user_id or "", []):
            if mission.get("id") == mission_id:
                mission["is_active"] = False
        if user_id:
            for row in self._user_missions.get(user_id, []):
                if row.get("mission_id") == mission_id:
                    row["is_visible"] = False
                    row["updated_at"] = utc_now()

    def _mission_definition_from_db(self, mission_id: str, user_id: str | None = None) -> dict[str, Any] | None:
        if self.use_postgres:
            if self.postgres_column_exists("missions", "owner_user_id") and user_id:
                row = postgres_db.fetch_one(
                    """
                    select *
                    from missions
                    where id = %s
                      and (owner_user_id is null or owner_user_id = %s::uuid)
                    limit 1
                    """,
                    (mission_id, user_id),
                )
            else:
                row = postgres_db.fetch_one("select * from missions where id = %s limit 1", (mission_id,))
            return dict(row) if row else None
        if self.use_supabase:
            rows = self._table("missions").select("*").eq("id", mission_id).execute().data
            if not rows:
                return None
            if user_id:
                matching = [row for row in rows if not row.get("owner_user_id") or row.get("owner_user_id") == user_id]
                return matching[0] if matching else None
            else:
                return rows[0]
        return next((mission for mission in self._mission_definitions(user_id, include_dynamic=True) if mission["id"] == mission_id), None)

    def _hydrate_runtime_mission_fields(
        self,
        user_id: str,
        mission: dict[str, Any],
        runtime_missions: dict[str, dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        runtime_map = runtime_missions or {
            str(item["id"]): item
            for item in self._mission_definitions(user_id, include_dynamic=True)
        }
        runtime = runtime_map.get(str(mission.get("id") or ""))
        if not runtime:
            return mission

        hydrated = dict(mission)
        for key in ("title_key", "title_params", "description_key", "description_params"):
            if hydrated.get(key) is None and runtime.get(key) is not None:
                hydrated[key] = deepcopy(runtime[key])
        return hydrated

    def _mission_definitions_for_rows(self, user_id: str, rows: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
        mission_ids = sorted({str(row.get("mission_id") or "") for row in rows if row.get("mission_id")})
        if not mission_ids:
            return {}
        runtime_missions = {
            str(item["id"]): item
            for item in self._mission_definitions(user_id, include_dynamic=True)
        }

        if self.use_postgres:
            placeholders = ", ".join(["%s"] * len(mission_ids))
            if self.postgres_column_exists("missions", "owner_user_id"):
                fetched = postgres_db.fetch_all(
                    f"""
                    select *
                    from missions
                    where id in ({placeholders})
                      and (owner_user_id is null or owner_user_id = %s::uuid)
                    """,
                    (*mission_ids, user_id),
                )
            else:
                fetched = postgres_db.fetch_all(
                    f"select * from missions where id in ({placeholders})",
                    tuple(mission_ids),
                )
            return {
                str(item["id"]): self._hydrate_runtime_mission_fields(user_id, dict(item), runtime_missions)
                for item in fetched
            }

        if self.use_supabase:
            fetched = self._table("missions").select("*").in_("id", mission_ids).execute().data
            mapped = {}
            for item in fetched:
                owner_user_id = item.get("owner_user_id")
                if owner_user_id and str(owner_user_id) != str(user_id):
                    continue
                mapped[str(item["id"])] = self._hydrate_runtime_mission_fields(user_id, item, runtime_missions)
            return mapped

        return {str(mission["id"]): mission for mission in runtime_missions.values() if str(mission["id"]) in mission_ids}

    def _visible_mission_items(self, user_id: str, mission_type: str | None = None) -> list[tuple[dict[str, Any], dict[str, Any]]]:
        cache_key = f"{user_id}:{mission_type or 'all'}:{today_scope()}:{week_scope()}"
        cached = self._visible_mission_items_cache.get(cache_key)
        if cached and monotonic() - float(cached.get("created_at", 0.0)) < FAST_RESPONSE_CACHE_TTL_SECONDS:
            return deepcopy(cached["value"])

        if self.use_postgres:
            runtime_missions = {
                str(item["id"]): item
                for item in self._mission_definitions(user_id, include_dynamic=True)
            }
            params: list[Any] = [user_id, user_id]
            where = [
                "um.user_id = %s::uuid",
                "(m.owner_user_id is null or m.owner_user_id = %s::uuid)",
                "(coalesce(um.is_visible, true) = true or (coalesce(um.is_completed, false) = true and coalesce(um.is_claimed, false) = false))",
            ]
            if mission_type:
                where.append("m.type = %s")
                where.append("um.date_scope = %s")
                params.extend([mission_type, mission_scope_for_type(mission_type)])
            rows = postgres_db.fetch_all(
                f"""
                select
                  um.id as row_id,
                  um.user_id as row_user_id,
                  um.mission_id as row_mission_id,
                  um.progress as row_progress,
                  um.is_completed as row_is_completed,
                  um.is_claimed as row_is_claimed,
                  um.is_visible as row_is_visible,
                  um.date_scope as row_date_scope,
                  um.created_at as row_created_at,
                  um.updated_at as row_updated_at,
                  um.completed_at as row_completed_at,
                  um.claimed_at as row_claimed_at,
                  m.id as mission_id,
                  m.type as mission_type,
                  m.title as mission_title,
                  m.description as mission_description,
                  m.target_type as mission_target_type,
                  m.target_value as mission_target_value,
                  m.reward_xp as mission_reward_xp,
                  m.reward_coins as mission_reward_coins,
                  m.generated_by as mission_generated_by,
                  m.generated_reason as mission_generated_reason,
                  m.refresh_cost as mission_refresh_cost,
                  m.refresh_index as mission_refresh_index,
                  m.quest_scope as mission_quest_scope,
                  m.period_key as mission_period_key,
                  m.difficulty as mission_difficulty,
                  m.buddy_reward as mission_buddy_reward,
                  m.metadata as mission_metadata,
                  m.owner_user_id as mission_owner_user_id,
                  m.is_active as mission_is_active
                from user_missions um
                join missions m on m.id = um.mission_id
                where {" and ".join(where)}
                order by
                  case when coalesce(um.is_completed, false) then 1 else 0 end,
                  case when coalesce(um.is_claimed, false) then 1 else 0 end,
                  um.created_at,
                  m.id
                """,
                tuple(params),
            )
            items: list[tuple[dict[str, Any], dict[str, Any]]] = []
            for item in rows:
                row = {
                    "id": item["row_id"],
                    "user_id": item["row_user_id"],
                    "mission_id": item["row_mission_id"],
                    "progress": item["row_progress"],
                    "is_completed": item["row_is_completed"],
                    "is_claimed": item["row_is_claimed"],
                    "is_visible": item["row_is_visible"],
                    "date_scope": item["row_date_scope"],
                    "created_at": item["row_created_at"],
                    "updated_at": item["row_updated_at"],
                    "completed_at": item["row_completed_at"],
                    "claimed_at": item["row_claimed_at"],
                }
                mission = self._hydrate_runtime_mission_fields(
                    user_id,
                    {
                        "id": item["mission_id"],
                        "type": item["mission_type"],
                        "title": item["mission_title"],
                        "description": item["mission_description"],
                        "target_type": item["mission_target_type"],
                        "target_value": item["mission_target_value"],
                        "reward_xp": item["mission_reward_xp"],
                        "reward_coins": item["mission_reward_coins"],
                        "generated_by": item["mission_generated_by"],
                        "generated_reason": item["mission_generated_reason"],
                        "refresh_cost": item["mission_refresh_cost"],
                        "refresh_index": item["mission_refresh_index"],
                        "quest_scope": item["mission_quest_scope"],
                        "period_key": item["mission_period_key"],
                        "difficulty": item["mission_difficulty"],
                        "buddy_reward": item["mission_buddy_reward"],
                        "metadata": item["mission_metadata"] or {},
                        "owner_user_id": item["mission_owner_user_id"],
                        "is_active": item["mission_is_active"],
                    },
                    runtime_missions,
                )
                items.append((mission, row))
            self._visible_mission_items_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(items)}
            return items

        items: list[tuple[dict[str, Any], dict[str, Any]]] = []
        rows = self._mission_rows(user_id)
        mission_map = self._mission_definitions_for_rows(user_id, rows)
        for row in rows:
            if not self._mission_row_is_visible(row):
                continue
            mission = mission_map.get(str(row["mission_id"]))
            if not mission:
                continue
            if mission_type and mission.get("type") != mission_type:
                continue
            if not self._row_matches_scope(row, str(mission.get("type") or "")):
                continue
            items.append((mission, row))
        items.sort(
            key=lambda item: (
                0 if not item[1].get("is_completed") else 1,
                0 if not item[1].get("is_claimed") else 1,
                str(item[1].get("created_at") or ""),
                str(item[0].get("id") or ""),
            )
        )
        self._visible_mission_items_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(items)}
        return items

    def ensure_mission_rows(self, user_id: str) -> None:
        ensure_key = f"{user_id}:{today_scope()}:{week_scope()}"
        if ensure_key in self._ensured_mission_rows_keys:
            return
        definitions = self._mission_definitions(user_id, include_dynamic=True)
        if self.use_postgres:
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    self._insert_generated_mission_definitions_postgres(cursor, definitions)
                    cursor.execute("select mission_id, date_scope from user_missions where user_id = %s::uuid", (user_id,))
                    existing = cursor.fetchall()
                    existing_keys = {(row["mission_id"], row.get("date_scope")) for row in existing}
                    rows_to_insert = []
                    for mission in definitions:
                        date_scope = mission_scope_for_type(mission["type"])
                        if (mission["id"], date_scope) in existing_keys:
                            continue
                        rows_to_insert.append((str(uuid4()), user_id, mission["id"], date_scope))
                    if rows_to_insert:
                        values_sql = ", ".join(["(%s::uuid, %s::uuid, %s, 0, false, false, %s, now(), now())"] * len(rows_to_insert))
                        params = tuple(value for row in rows_to_insert for value in row)
                        cursor.execute(
                            f"""
                            insert into user_missions (id, user_id, mission_id, progress, is_completed, is_claimed, date_scope, created_at, updated_at)
                            values {values_sql}
                            on conflict (user_id, mission_id, date_scope) do nothing
                            """,
                            params,
                        )
                connection.commit()
            self._ensured_mission_rows_keys.add(ensure_key)
            return

        if self.use_supabase:
            self._upsert_mission_definitions_supabase(definitions)
            existing = self._table("user_missions").select("*").eq("user_id", user_id).execute().data
            existing_keys = {(row["mission_id"], row.get("date_scope")) for row in existing}
            rows = []
            for mission in definitions:
                date_scope = mission_scope_for_type(mission["type"])
                if (mission["id"], date_scope) not in existing_keys:
                    rows.append({"id": str(uuid4()), "user_id": user_id, "mission_id": mission["id"], "progress": 0, "is_completed": False, "is_claimed": False, "is_visible": True, "date_scope": date_scope, "created_at": utc_now(), "updated_at": utc_now()})
            if rows:
                self._table("user_missions").insert(rows).execute()
            self._ensured_mission_rows_keys.add(ensure_key)
            return

        rows = self._user_missions.setdefault(user_id, [])
        existing_keys = {(row["mission_id"], row.get("date_scope")) for row in rows}
        for mission in definitions:
            date_scope = mission_scope_for_type(mission["type"])
            if (mission["id"], date_scope) not in existing_keys:
                rows.append({"id": str(uuid4()), "user_id": user_id, "mission_id": mission["id"], "progress": 0, "is_completed": False, "is_claimed": False, "is_visible": True, "date_scope": date_scope, "created_at": utc_now(), "updated_at": utc_now()})
        self._ensured_mission_rows_keys.add(ensure_key)

    def sync_stat_based_missions(self, user_id: str) -> None:
        stats = self.get_stats(user_id)
        rows = self._mission_rows(user_id)
        mission_map = self._mission_definitions_for_rows(user_id, rows)
        changed_rows: list[dict[str, Any]] = []

        for row in rows:
            if not self._mission_row_is_visible(row):
                continue
            mission = mission_map.get(str(row["mission_id"]))
            if not mission or mission["target_type"] not in {"login_streak"}:
                continue
            next_progress = min(mission["target_value"], self._metric_value(stats, mission["target_type"]))
            next_completed = next_progress >= mission["target_value"]
            if row.get("progress") == next_progress and bool(row.get("is_completed")) == next_completed:
                continue
            row["progress"] = next_progress
            row["is_completed"] = next_completed
            row["completed_at"] = utc_now() if next_completed else None
            row["updated_at"] = utc_now()
            changed_rows.append(row)

        if not changed_rows:
            return

        if self.use_postgres:
            for row in changed_rows:
                postgres_db.execute(
                    """
                    update user_missions
                    set progress = %s,
                        is_completed = %s,
                        completed_at = %s,
                        updated_at = now()
                    where id = %s::uuid
                    """,
                    (row["progress"], row["is_completed"], row.get("completed_at"), row["id"]),
                )
            return

        if self.use_supabase:
            for row in changed_rows:
                self._table("user_missions").update(row).eq("id", row["id"]).execute()

    def format_mission(self, mission: dict[str, Any], row: dict[str, Any] | None) -> dict[str, Any]:
        progress = row.get("progress", 0) if row else 0
        completed = bool(row.get("is_completed")) if row else False
        generated_reason = str(mission.get("generated_reason") or "")
        return {
            "id": mission["id"],
            "type": mission["type"],
            "title": mission["title"],
            "titleKey": mission.get("title_key") or f"missionsCatalog.{mission['id']}.title",
            "titleParams": mission.get("title_params"),
            "description": mission["description"],
            "descriptionKey": mission.get("description_key") or f"missionsCatalog.{mission['id']}.description",
            "descriptionParams": mission.get("description_params"),
            "progress": progress,
            "target": mission["target_value"],
            "targetValue": mission["target_value"],
            "rewardXp": mission["reward_xp"],
            "rewardCoins": mission["reward_coins"],
            "reward": f"+{mission['reward_xp']} XP" + (f" \u00b7 +{mission['reward_coins']} coin" if mission["reward_coins"] else ""),
            "completed": completed,
            "isCompleted": completed,
            "isClaimed": bool(row.get("is_claimed")) if row else False,
            "generatedBy": mission.get("generated_by"),
            "generatedReason": generated_reason,
            "refreshCost": int(mission.get("refresh_cost", 0) or 0),
            "refreshIndex": int(mission.get("refresh_index", 0) or 0),
            "questScope": mission.get("quest_scope") or mission.get("type"),
            "periodKey": mission.get("period_key"),
            "difficulty": mission.get("difficulty"),
            "buddyReward": mission.get("buddy_reward"),
            "aiGenerated": bool(mission.get("generated_by")),
        }

    def complete_mission(self, user_id: str, mission_id: str) -> dict[str, Any]:
        mission = self.get_mission_definition(mission_id, user_id=user_id)
        rows = self._mission_rows(user_id)
        row = next((item for item in rows if item["mission_id"] == mission_id and self._row_matches_scope(item, mission["type"])), None)
        if not row:
            self.ensure_mission_rows(user_id)
            return self.complete_mission(user_id, mission_id)
        row["progress"] = mission["target_value"]
        row["is_completed"] = True
        row["completed_at"] = utc_now()
        row["updated_at"] = utc_now()
        if self.use_postgres:
            postgres_db.execute(
                "update user_missions set progress = %s, is_completed = true, completed_at = now(), updated_at = now() where id = %s::uuid",
                (row["progress"], row["id"]),
            )
        if self.use_supabase:
            self._table("user_missions").update(row).eq("id", row["id"]).execute()
        return self.format_mission(mission, row)

    def claim_mission(self, user_id: str, mission_id: str) -> dict[str, Any]:
        mission = self.get_mission_definition(mission_id, user_id=user_id)
        self.sync_stat_based_missions(user_id)
        if self.use_postgres:
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        select *
                        from user_missions
                        where user_id = %s::uuid
                          and mission_id = %s
                          and date_scope = %s
                        order by created_at desc
                        limit 1
                        """,
                        (user_id, mission_id, mission_scope_for_type(mission["type"])),
                    )
                    row = cursor.fetchone()
                    if not row or not row.get("is_completed"):
                        raise HTTPException(status_code=400, detail="Mission is not completed")
                    if row.get("is_claimed"):
                        raise HTTPException(status_code=409, detail="Mission reward already claimed")
                    cursor.execute(
                        "update user_missions set is_claimed = true, claimed_at = now(), updated_at = now() where id = %s::uuid",
                        (row["id"],),
                    )
                    cursor.execute(
                        """
                        update user_stats
                        set xp = xp + %s,
                            coins = coins + %s,
                            updated_at = now()
                        where user_id = %s::uuid
                        """,
                        (mission["reward_xp"], mission["reward_coins"], user_id),
                    )
                connection.commit()
            row = dict(row)
            row["is_claimed"] = True
            row["claimed_at"] = utc_now()
            row["updated_at"] = utc_now()
            return self.format_mission(mission, row)

        row = next((item for item in self._mission_rows(user_id) if item["mission_id"] == mission_id and self._row_matches_scope(item, mission["type"])), None)
        if not row or not row.get("is_completed"):
            raise HTTPException(status_code=400, detail="Mission is not completed")
        if row.get("is_claimed"):
            raise HTTPException(status_code=409, detail="Mission reward already claimed")
        row["is_claimed"] = True
        row["claimed_at"] = utc_now()
        row["updated_at"] = utc_now()
        stats = self.get_stats(user_id)
        self.update_stats(user_id, {"xp": stats["xp"] + mission["reward_xp"], "coins": stats["coins"] + mission["reward_coins"]})
        if self.use_postgres:
            postgres_db.execute(
                "update user_missions set is_claimed = true, claimed_at = now(), updated_at = now() where id = %s::uuid",
                (row["id"],),
            )
        if self.use_supabase:
            self._table("user_missions").update(row).eq("id", row["id"]).execute()
        return self.format_mission(mission, row)

    def _recent_completed_missions(
        self,
        user_id: str,
        quest_scope: str,
        limit: int = 6,
        current_items: list[tuple[dict[str, Any], dict[str, Any]]] | None = None,
    ) -> list[str]:
        normalized_scope = normalize_quest_scope(quest_scope)
        items: list[tuple[str, str]] = []
        source_items = current_items if current_items is not None else self._visible_mission_items(user_id, normalized_scope)
        for mission, row in source_items:
            if not row.get("is_completed"):
                continue
            items.append((mission.get("title") or mission.get("id") or "", str(row.get("completed_at") or row.get("updated_at") or "")))
        items.sort(key=lambda item: item[1], reverse=True)
        return [title for title, _ in items[:limit] if title]

    def build_ai_quest_refresh_context(
        self,
        user_id: str,
        quest_scope: str,
        current_items: list[tuple[dict[str, Any], dict[str, Any]]] | None = None,
    ) -> dict[str, Any]:
        self.ensure_user_defaults(user_id)
        normalized_scope = normalize_quest_scope(quest_scope)
        stats = self.get_stats(user_id)
        scoped_items = current_items if current_items is not None else self._visible_mission_items(user_id, normalized_scope)
        proficiency_rows: list[dict[str, Any]] = []
        if self.use_postgres and self.postgres_table_exists("user_proficiency"):
            proficiency_rows = [
                dict(row)
                for row in postgres_db.fetch_all(
                    """
                    select skill, elo_rating, cefr_level, total_answers, correct_answers
                    from user_proficiency
                    where user_id = %s::uuid
                    order by total_answers desc nulls last, skill
                    limit 4
                    """,
                    (user_id,),
                )
            ]
        if proficiency_rows:
            topic_progress = []
            for row in proficiency_rows:
                total_answers = int(row.get("total_answers", 0) or 0)
                correct_answers = int(row.get("correct_answers", 0) or 0)
                score = round((correct_answers / total_answers) * 100) if total_answers > 0 else 0
                topic_progress.append(
                    {
                        "topic": format_topic_label(str(row.get("skill") or "general")),
                        "score": score,
                        "correctAnswers": correct_answers,
                        "totalAnswers": total_answers,
                    }
                )
        else:
            topic_progress = self.build_topic_progress(user_id)
        weak_topics = [item["topic"] for item in topic_progress if item["score"] < 60][:3]
        active_missions = [
            {
                "title": mission.get("title"),
                "type": TARGET_TYPE_TO_EVENT.get(str(mission.get("target_type") or ""), "COMPLETE_QUIZ"),
                "targetCount": mission.get("target_value"),
                "completed": bool(row.get("is_completed")),
                "claimed": bool(row.get("is_claimed")),
            }
            for mission, row in scoped_items
        ]
        quiz_completed = int(stats.get("total_quizzes", 0) or 0)
        context = {
            "level": int(stats.get("level", 1) or 1),
            "xp": int(stats.get("xp", 0) or 0),
            "coins": int(stats.get("coins", 0) or 0),
            "streak": int(stats.get("streak", 0) or 0),
            "quiz_completed": quiz_completed,
            "quiz_completed_today": min(quiz_completed, 3 if normalized_scope == "daily" else 7),
            "quiz_completed_this_week": quiz_completed,
            "weak_skills": weak_topics,
            "topic_progress": topic_progress[:4],
            "active_missions": active_missions,
            "recent_completed_missions": self._recent_completed_missions(user_id, normalized_scope, current_items=scoped_items),
            "buddy_state": {
                "energy": 76,
                "focus": 68,
                "joy": 84,
            },
        }
        if proficiency_rows:
            context["proficiency"] = proficiency_rows
        return context

    def quest_refresh_status(self, user_id: str, quest_scope: str) -> dict[str, Any]:
        self.ensure_user_defaults(user_id)
        normalized_scope = normalize_quest_scope(quest_scope)
        period_key = quest_period_key(normalized_scope)
        if self.use_postgres:
            self.ensure_postgres_quest_refresh_schema()
        if self.use_postgres and self.postgres_table_exists("quest_refresh_logs"):
            row = postgres_db.fetch_one(
                """
                select count(*) as refresh_count
                from quest_refresh_logs
                where user_id = %s::uuid
                  and quest_scope = %s
                  and period_key = %s
                  and status = 'applied'
                """,
                (user_id, normalized_scope, period_key),
            )
            refresh_count = int((row or {}).get("refresh_count") or 0)
        elif self.use_supabase:
            rows = (
                self._table("quest_refresh_logs")
                .select("refresh_index, refresh_cost, status, created_at")
                .eq("user_id", user_id)
                .eq("quest_scope", normalized_scope)
                .eq("period_key", period_key)
                .eq("status", "applied")
                .execute()
                .data
            )
            refresh_count = len(rows)
        else:
            refresh_count = int(self._settings.setdefault(user_id, {}).get(f"quest_refresh_count:{normalized_scope}:{period_key}", 0) or 0)
        next_index = refresh_count + 1
        next_cost = quest_refresh_cost(next_index) if next_index <= 3 else None
        if self.use_postgres:
            row = postgres_db.fetch_one(
                """
                select exists (
                  select 1
                  from user_missions um
                  join missions m on m.id = um.mission_id
                  where um.user_id = %s::uuid
                    and um.date_scope = %s
                    and m.type = %s
                    and (m.owner_user_id is null or m.owner_user_id = %s::uuid)
                    and (coalesce(um.is_visible, true) = true or (coalesce(um.is_completed, false) = true and coalesce(um.is_claimed, false) = false))
                    and coalesce(um.is_completed, false) = false
                ) as has_incomplete
                """,
                (user_id, mission_scope_for_type(normalized_scope), normalized_scope, user_id),
            )
            has_incomplete = bool((row or {}).get("has_incomplete"))
        else:
            current_items = self._visible_mission_items(user_id, normalized_scope)
            has_incomplete = any(not row.get("is_completed") for _, row in current_items)
        return {
            "questScope": normalized_scope,
            "periodKey": period_key,
            "refreshCount": refresh_count,
            "nextRefreshIndex": next_index,
            "nextCost": next_cost,
            "canRefresh": refresh_count < 3,
            "hasIncomplete": has_incomplete,
            "remainingRefreshes": max(0, 3 - refresh_count),
            "remainingPaidRefreshes": max(0, 2 - max(0, refresh_count - 1)),
        }

    def _materialize_generated_missions(
        self,
        user_id: str,
        quest_scope: str,
        period_key: str,
        refresh_index: int,
        refresh_cost: int,
        generated_quests: list[dict[str, Any]],
        generated_by: str,
    ) -> list[dict[str, Any]]:
        definitions: list[dict[str, Any]] = []
        for quest in generated_quests:
            mission_id = f"ai-{quest_scope}-{period_key}-{refresh_index}-{uuid4().hex[:8]}"
            target_type = QUEST_EVENT_TO_TARGET_TYPE.get(str(quest["type"]).upper(), "quiz_completed")
            definitions.append(
                {
                    "id": mission_id,
                    "owner_user_id": user_id,
                    "type": quest_scope,
                    "quest_scope": quest_scope,
                    "period_key": period_key,
                    "title": quest["title"],
                    "description": quest["description"],
                    "target_type": target_type,
                    "target_value": int(quest["target_count"]),
                    "reward_xp": int(quest["reward_xp"]),
                    "reward_coins": int(quest["reward_coin"]),
                    "generated_by": generated_by,
                    "generated_reason": quest["reason"],
                    "refresh_cost": refresh_cost,
                    "refresh_index": refresh_index,
                    "difficulty": quest.get("difficulty"),
                    "buddy_reward": quest.get("buddy_reward"),
                    "metadata": {
                        "quest_type": quest["type"],
                        "generated_reason": quest["reason"],
                        "buddy_reward": quest.get("buddy_reward"),
                    },
                    "is_active": True,
                }
            )
        return definitions

    def _build_refreshed_mission_response(
        self,
        user_id: str,
        current_items: list[tuple[dict[str, Any], dict[str, Any]]],
        generated_definitions: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        preserved = [
            self.format_mission(mission, row)
            for mission, row in current_items
            if bool(row.get("is_completed")) and not bool(row.get("is_claimed"))
        ]
        generated = [
            self.format_mission(
                mission,
                {
                    "progress": 0,
                    "is_completed": False,
                    "is_claimed": False,
                    "created_at": utc_now(),
                    "updated_at": utc_now(),
                },
            )
            for mission in generated_definitions
        ]
        return preserved + generated

    def _insert_generated_mission_definitions_postgres(self, cursor: Any, definitions: list[dict[str, Any]]) -> None:
        if not definitions:
            return
        has_owner_user_id = self.postgres_column_exists("missions", "owner_user_id")
        has_generated_by = self.postgres_column_exists("missions", "generated_by")
        has_generated_reason = self.postgres_column_exists("missions", "generated_reason")
        has_refresh_cost = self.postgres_column_exists("missions", "refresh_cost")
        has_refresh_index = self.postgres_column_exists("missions", "refresh_index")
        has_quest_scope = self.postgres_column_exists("missions", "quest_scope")
        has_period_key = self.postgres_column_exists("missions", "period_key")
        has_difficulty = self.postgres_column_exists("missions", "difficulty")
        has_buddy_reward = self.postgres_column_exists("missions", "buddy_reward")
        has_metadata = self.postgres_column_exists("missions", "metadata")

        columns = ["id", "title", "description", "type", "target_type", "target_value", "reward_xp", "reward_coins", "is_active"]
        if has_owner_user_id:
            columns.append("owner_user_id")
        if has_generated_by:
            columns.append("generated_by")
        if has_generated_reason:
            columns.append("generated_reason")
        if has_refresh_cost:
            columns.append("refresh_cost")
        if has_refresh_index:
            columns.append("refresh_index")
        if has_quest_scope:
            columns.append("quest_scope")
        if has_period_key:
            columns.append("period_key")
        if has_difficulty:
            columns.append("difficulty")
        if has_buddy_reward:
            columns.append("buddy_reward")
        if has_metadata:
            columns.append("metadata")

        row_placeholders: list[str] = []
        params: list[Any] = []
        for mission in definitions:
            values: list[Any] = [
                mission["id"],
                mission["title"],
                mission["description"],
                mission["type"],
                mission["target_type"],
                mission["target_value"],
                mission["reward_xp"],
                mission["reward_coins"],
                bool(mission.get("is_active", True)),
            ]
            if has_owner_user_id:
                values.append(mission.get("owner_user_id"))
            if has_generated_by:
                values.append(mission.get("generated_by"))
            if has_generated_reason:
                values.append(mission.get("generated_reason"))
            if has_refresh_cost:
                values.append(int(mission.get("refresh_cost", 0) or 0))
            if has_refresh_index:
                values.append(int(mission.get("refresh_index", 0) or 0))
            if has_quest_scope:
                values.append(mission.get("quest_scope"))
            if has_period_key:
                values.append(mission.get("period_key"))
            if has_difficulty:
                values.append(mission.get("difficulty"))
            if has_buddy_reward:
                values.append(mission.get("buddy_reward"))
            if has_metadata:
                values.append(json.dumps(mission.get("metadata") or {}, ensure_ascii=False))
            row_placeholders.append(f"({', '.join(['%s'] * len(values))})")
            params.extend(values)

        cursor.execute(
            f"""
            insert into missions ({", ".join(columns)})
            values {", ".join(row_placeholders)}
            """,
            tuple(params),
        )

    def refresh_ai_missions(self, user_id: str, quest_scope: str) -> dict[str, Any]:
        self.ensure_user_defaults(user_id)
        normalized_scope = normalize_quest_scope(quest_scope)
        if self.use_postgres:
            self.ensure_postgres_quest_refresh_schema()

        period_key = quest_period_key(normalized_scope)
        if self.use_postgres and self.postgres_table_exists("quest_refresh_logs"):
            preview_row = postgres_db.fetch_one(
                """
                select count(*) as refresh_count
                from quest_refresh_logs
                where user_id = %s::uuid
                  and quest_scope = %s
                  and period_key = %s
                  and status = 'applied'
                """,
                (user_id, normalized_scope, period_key),
            )
            refresh_count = int((preview_row or {}).get("refresh_count") or 0)
        elif self.use_supabase:
            preview_rows = (
                self._table("quest_refresh_logs")
                .select("refresh_index")
                .eq("user_id", user_id)
                .eq("quest_scope", normalized_scope)
                .eq("period_key", period_key)
                .eq("status", "applied")
                .execute()
                .data
            )
            refresh_count = len(preview_rows)
        else:
            refresh_count = int(self._settings.setdefault(user_id, {}).get(f"quest_refresh_count:{normalized_scope}:{period_key}", 0) or 0)
        if refresh_count >= 3:
            raise HTTPException(status_code=400, detail="Bạn đã dùng hết lượt làm mới trong chu kỳ này.")

        current_items = self._visible_mission_items(user_id, normalized_scope)
        context = self.build_ai_quest_refresh_context(user_id, normalized_scope, current_items=current_items)
        generated_quests, generated_by = generate_ai_quests(normalized_scope, context)
        if len(generated_quests) < 3:
            generated_quests = build_fallback_quests(normalized_scope, context)
            generated_by = "fallback"
        refresh_index = refresh_count + 1
        refresh_cost = quest_refresh_cost(refresh_index)
        definitions = self._materialize_generated_missions(user_id, normalized_scope, period_key, refresh_index, refresh_cost, generated_quests, generated_by)

        if self.use_postgres:
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    self._ensure_user_defaults_postgres_cached(user_id, cursor)
                    cursor.execute("select user_id, coins from user_stats where user_id = %s::uuid for update", (user_id,))
                    stats_row = cursor.fetchone()
                    if not stats_row:
                        raise HTTPException(status_code=404, detail="User stats not found")
                    cursor.execute(
                        """
                        select count(*) as count
                        from quest_refresh_logs
                        where user_id = %s::uuid
                          and quest_scope = %s
                          and period_key = %s
                          and status = 'applied'
                        """,
                        (user_id, normalized_scope, period_key),
                    )
                    applied_count = int((cursor.fetchone() or {}).get("count") or 0)
                    if applied_count >= 3:
                        raise HTTPException(status_code=400, detail="Bạn đã dùng hết lượt làm mới trong chu kỳ này.")
                    refresh_index = applied_count + 1
                    refresh_cost = quest_refresh_cost(refresh_index)
                    if refresh_cost > int(stats_row.get("coins") or 0):
                        raise HTTPException(status_code=400, detail="Bạn không đủ xu để làm mới nhiệm vụ.")
                    definitions = self._materialize_generated_missions(user_id, normalized_scope, period_key, refresh_index, refresh_cost, generated_quests, generated_by)
                    if not definitions:
                        raise HTTPException(status_code=500, detail="Không tạo được nhiệm vụ mới.")
                    self._upsert_mission_definitions_postgres(cursor, definitions)
                    cursor.execute(
                        """
                        update user_missions
                        set is_visible = false,
                            updated_at = now()
                        where user_id = %s::uuid
                          and date_scope = %s
                          and (
                            not is_completed
                            or is_claimed
                          )
                        """,
                        (user_id, mission_scope_for_type(normalized_scope)),
                    )
                    rows_to_insert = [(str(uuid4()), user_id, mission["id"], mission_scope_for_type(normalized_scope)) for mission in definitions]
                    values_sql = ", ".join(["(%s::uuid, %s::uuid, %s, 0, false, false, true, %s, now(), now())"] * len(rows_to_insert))
                    params = tuple(value for row in rows_to_insert for value in row)
                    cursor.execute(
                        f"""
                        insert into user_missions (id, user_id, mission_id, progress, is_completed, is_claimed, is_visible, date_scope, created_at, updated_at)
                        values {values_sql}
                        """,
                        params,
                    )
                    if refresh_cost > 0:
                        cursor.execute(
                            """
                            update user_stats
                            set coins = coins - %s,
                                updated_at = now()
                            where user_id = %s::uuid
                            """,
                            (refresh_cost, user_id),
                        )
                    cursor.execute(
                        """
                        insert into quest_refresh_logs (id, user_id, quest_scope, period_key, refresh_index, refresh_cost, status, created_at, updated_at)
                        values (%s::uuid, %s::uuid, %s, %s, %s, %s, 'applied', now(), now())
                        """,
                        (str(uuid4()), user_id, normalized_scope, period_key, refresh_index, refresh_cost),
                    )
                connection.commit()
            self._invalidate_user_caches(user_id)
            missions = self._build_refreshed_mission_response(user_id, current_items, definitions)
            status_payload = {
                "questScope": normalized_scope,
                "periodKey": period_key,
                "refreshCount": refresh_index,
                "nextRefreshIndex": refresh_index + 1,
                "nextCost": quest_refresh_cost(refresh_index + 1) if refresh_index + 1 <= 3 else None,
                "canRefresh": refresh_index < 3,
                "hasIncomplete": True,
                "remainingRefreshes": max(0, 3 - refresh_index),
                "remainingPaidRefreshes": max(0, 2 - max(0, refresh_index - 1)),
            }
            return {
                "questScope": normalized_scope,
                "periodKey": period_key,
                "refreshIndex": refresh_index,
                "refreshCost": refresh_cost,
                "missions": missions,
                "status": status_payload,
                "generatedBy": generated_by,
            }

        if self.use_supabase:
            rows = self._mission_rows(user_id)
            stats = self.get_stats(user_id)
            applied_count = refresh_count
            refresh_index = applied_count + 1
            refresh_cost = quest_refresh_cost(refresh_index)
            if refresh_cost > int(stats.get("coins", 0) or 0):
                raise HTTPException(status_code=400, detail="Bạn không đủ xu để làm mới nhiệm vụ.")
            if not definitions:
                raise HTTPException(status_code=500, detail="Không tạo được nhiệm vụ mới.")
            self._custom_missions.setdefault(user_id, []).extend(definitions)
            self._upsert_mission_definitions_supabase(definitions)
            rows_to_hide = [
                {**row, "is_visible": False, "updated_at": utc_now()}
                for row in rows
                if row.get("date_scope") == mission_scope_for_type(normalized_scope) and (not row.get("is_completed") or row.get("is_claimed"))
            ]
            for row in rows_to_hide:
                self._table("user_missions").update(row).eq("id", row["id"]).execute()
            inserted_rows = [
                {
                    "id": str(uuid4()),
                    "user_id": user_id,
                    "mission_id": mission["id"],
                    "progress": 0,
                    "is_completed": False,
                    "is_claimed": False,
                    "is_visible": True,
                    "date_scope": mission_scope_for_type(normalized_scope),
                    "created_at": utc_now(),
                    "updated_at": utc_now(),
                }
                for mission in definitions
            ]
            if inserted_rows:
                self._table("user_missions").insert(inserted_rows).execute()
            if refresh_cost > 0:
                self.update_stats(user_id, {"coins": int(stats.get("coins", 0) or 0) - refresh_cost})
            self._table("quest_refresh_logs").insert(
                {
                    "id": str(uuid4()),
                    "user_id": user_id,
                    "quest_scope": normalized_scope,
                    "period_key": period_key,
                    "refresh_index": refresh_index,
                    "refresh_cost": refresh_cost,
                    "status": "applied",
                    "created_at": utc_now(),
                    "updated_at": utc_now(),
                }
            ).execute()
            self._invalidate_user_caches(user_id)
            missions = self._build_refreshed_mission_response(user_id, current_items, definitions)
            status_payload = {
                "questScope": normalized_scope,
                "periodKey": period_key,
                "refreshCount": refresh_index,
                "nextRefreshIndex": refresh_index + 1,
                "nextCost": quest_refresh_cost(refresh_index + 1) if refresh_index + 1 <= 3 else None,
                "canRefresh": refresh_index < 3,
                "hasIncomplete": True,
                "remainingRefreshes": max(0, 3 - refresh_index),
                "remainingPaidRefreshes": max(0, 2 - max(0, refresh_index - 1)),
            }
            return {
                "questScope": normalized_scope,
                "periodKey": period_key,
                "refreshIndex": refresh_index,
                "refreshCost": refresh_cost,
                "missions": missions,
                "status": status_payload,
                "generatedBy": generated_by,
            }

        rows = self._user_missions.setdefault(user_id, [])
        count_key = f"quest_refresh_count:{normalized_scope}:{period_key}"
        applied_count = int(self._settings.setdefault(user_id, {}).get(count_key, 0) or 0)
        if applied_count >= 3:
            raise HTTPException(status_code=400, detail="Bạn đã dùng hết lượt làm mới trong chu kỳ này.")
        refresh_index = applied_count + 1
        refresh_cost = quest_refresh_cost(refresh_index)
        stats = self.get_stats(user_id)
        if refresh_cost > int(stats.get("coins", 0) or 0):
            raise HTTPException(status_code=400, detail="Bạn không đủ xu để làm mới nhiệm vụ.")
        self._custom_missions.setdefault(user_id, []).extend(definitions)
        rows[:] = [
            {**row, "is_visible": False, "updated_at": utc_now()}
            if row.get("date_scope") == mission_scope_for_type(normalized_scope) and (not row.get("is_completed") or row.get("is_claimed"))
            else row
            for row in rows
        ]
        for mission in definitions:
            rows.append(
                {
                    "id": str(uuid4()),
                    "user_id": user_id,
                    "mission_id": mission["id"],
                    "progress": 0,
                    "is_completed": False,
                    "is_claimed": False,
                    "is_visible": True,
                    "date_scope": mission_scope_for_type(normalized_scope),
                    "created_at": utc_now(),
                    "updated_at": utc_now(),
                }
            )
        self._settings[user_id][count_key] = refresh_index
        self.update_stats(user_id, {"coins": int(stats.get("coins", 0) or 0) - refresh_cost})
        self._invalidate_user_caches(user_id)
        missions = self._build_refreshed_mission_response(user_id, current_items, definitions)
        status_payload = {
            "questScope": normalized_scope,
            "periodKey": period_key,
            "refreshCount": refresh_index,
            "nextRefreshIndex": refresh_index + 1,
            "nextCost": quest_refresh_cost(refresh_index + 1) if refresh_index + 1 <= 3 else None,
            "canRefresh": refresh_index < 3,
            "hasIncomplete": True,
            "remainingRefreshes": max(0, 3 - refresh_index),
            "remainingPaidRefreshes": max(0, 2 - max(0, refresh_index - 1)),
        }
        return {
            "questScope": normalized_scope,
            "periodKey": period_key,
            "refreshIndex": refresh_index,
            "refreshCost": refresh_cost,
            "missions": missions,
            "status": status_payload,
            "generatedBy": generated_by,
        }

    def record_quest_progress_event(self, user_id: str, event_type: str, amount: int = 1) -> dict[str, Any]:
        self.ensure_user_defaults(user_id)
        normalized_event = str(event_type or "").strip().upper()
        target_type = QUEST_EVENT_TO_TARGET_TYPE.get(normalized_event)
        if not target_type:
            raise HTTPException(status_code=400, detail="Unsupported quest progress event")
        self.increment_missions(user_id, target_type, max(1, int(amount or 1)))
        self._invalidate_user_caches(user_id)
        return {"eventType": normalized_event, "targetType": target_type}

    def get_mission_definition(self, mission_id: str, user_id: str | None = None) -> dict[str, Any]:
        mission = self._mission_definition_from_db(mission_id, user_id=user_id)
        if not mission:
            mission = next((mission for mission in self._mission_definitions(user_id, include_dynamic=bool(user_id)) if mission["id"] == mission_id), None)
        if not mission:
            raise HTTPException(status_code=404, detail="Mission not found")
        return mission

    def list_quizzes(self) -> list[dict[str, Any]]:
        return [
            {
                "id": "generated-vocabulary",
                "title": "Vocabulary Quiz",
                "description": "Practice English vocabulary from dictionary",
                "level": 1,
                "topic": "Vocabulary",
                "rewardXp": 20,
                "rewardCoin": 5,
                "rewardCoins": 5,
            }
        ]

    def list_topics(self) -> list[dict[str, Any]]:
        if not self.use_postgres:
            return []
        rows = postgres_db.fetch_all("select id, slug, name, description from quiz_topics where is_active = true order by display_order, name")
        return [
            {
                "id": str(r["id"]),
                "slug": r["slug"],
                "name": r["name"],
                "description": r["description"],
            }
            for r in rows
        ]

    def get_quiz(self, quiz_id: str) -> dict[str, Any]:
        if not self.use_postgres:
            quiz = next((quiz for quiz in QUIZZES if quiz["id"] == quiz_id), None)
            if not quiz:
                raise HTTPException(status_code=404, detail="Quiz not found")
            return self.format_quiz_detail(quiz)
        raise HTTPException(status_code=400, detail="Use /quizzes/generate to create a dictionary quiz")

    def format_quiz_summary(self, quiz: dict[str, Any]) -> dict[str, Any]:
        return {"id": quiz["id"], "title": quiz["title"], "description": quiz["description"], "level": quiz["level"], "topic": quiz["topic"], "rewardXp": quiz["reward_xp"], "rewardCoin": quiz["reward_coins"], "rewardCoins": quiz["reward_coins"]}

    def format_quiz_detail(self, quiz: dict[str, Any]) -> dict[str, Any]:
        return {
            **self.format_quiz_summary(quiz),
            "questions": [
                {
                    "id": question["id"],
                    "question": question["question_text"],
                    "questionText": question["question_text"],
                    "explanation": question["explanation"],
                    "options": [{"id": option_id, "text": text, "optionText": text} for option_id, text, _is_correct in question["options"]],
                }
                for question in quiz["questions"]
            ],
        }

    def submit_attempt(
        self,
        user_id: str,
        quiz_id: str,
        answers: list[dict[str, str]],
        submission_token: str | None = None,
        background_tasks: Any | None = None,
    ) -> dict[str, Any]:
        if self.use_postgres:
            return self.submit_quiz_session_attempt(user_id, quiz_id, answers, submission_token, background_tasks)
        return self.submit_generated_attempt(user_id, quiz_id, answers, submission_token, background_tasks)

    def list_new_vocabulary_words(
        self,
        user_id: str,
        cefr_level: str,
        count: int | None = None,
        topic_id: str | None = None,
        include_learned: bool = False,
    ) -> list[dict[str, Any]]:
        where = ["q.cefr_level = %s", "q.skill = 'vocabulary'", "dw.is_active = true", "q.dictionary_word_id is not null"]
        params: list[Any] = [cefr_level]
        if topic_id:
            where.append("q.topic_id = %s::uuid")
            params.append(topic_id)

        def lemma_expr(alias: str) -> str:
            normalized = f"lower(regexp_replace({alias}.word, '[^a-z0-9-]', '', 'g'))"
            return f"""
              case
                when nullif({alias}.normalized_word, '') is not null then lower({alias}.normalized_word)
                when right({normalized}, 3) = 'ies' and length({normalized}) > 4
                  then left({normalized}, length({normalized}) - 3) || 'y'
                when right({normalized}, 3) in ('ses', 'xes', 'zes')
                  and length({normalized}) > 4
                  then left({normalized}, length({normalized}) - 2)
                when right({normalized}, 4) in ('ches', 'shes')
                  and length({normalized}) > 4
                  then left({normalized}, length({normalized}) - 2)
                when right({normalized}, 1) = 's'
                  and right({normalized}, 2) <> 'ss'
                  and length({normalized}) > 3
                  then left({normalized}, length({normalized}) - 1)
                else {normalized}
              end
            """

        word_lemma = lemma_expr("dw")
        studied_lemma = lemma_expr("studied_dw")

        limit_clause = "limit %s" if count is not None else ""
        limit_params: tuple[Any, ...] = (count * 3,) if count is not None else ()

        learned_filter = ""
        if not include_learned:
            learned_filter = f"""
              and not exists (
                select 1
                from (
                  select answer.is_correct
                  from quiz_attempts attempt
                  join quiz_attempt_answers answer on answer.attempt_id = attempt.id
                  join quiz_session_questions session_question on session_question.id::text = answer.question_id
                  join dictionary_words studied_dw on studied_dw.id = session_question.dictionary_word_id
                  where attempt.user_id = %s::uuid
                    and {studied_lemma} = {word_lemma}
                  order by attempt.created_at desc, answer.created_at desc
                  limit 1
                ) latest_answer
                where latest_answer.is_correct = true
              )
            """

        rows = postgres_db.fetch_all(
            f"""
            with candidate_words as (
            select
              dw.id,
              dw.word,
              lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) as word_key,
              {word_lemma} as lemma_key,
              coalesce(nullif(q.question_payload ->> 'partOfSpeech', ''), nullif(dw.type, 'unknown'), nullif(translated.type, ''), dw.type) as type,
              coalesce(nullif(q.correct_answer_payload ->> 'answer', ''), translated.meaning, dw.meaning) as meaning,
              coalesce(
                nullif(case when q.explanation like 'I can use %% when talking about %%.' then '' else q.explanation end, ''),
                nullif(case when (q.question_payload ->> 'example') like 'I can use %% when talking about %%.' then '' else q.question_payload ->> 'example' end, ''),
                nullif(case when dw.example like 'I can use %% when talking about %%.' then '' else dw.example end, ''),
                nullif(case when translated.example like 'I can use %% when talking about %%.' then '' else translated.example end, ''),
                ''
              ) as example,
              coalesce(nullif(dw.pronunciation, ''), translated.pronunciation, '') as pronunciation,
              dw.difficulty_level,
              qt.slug as topic_slug,
              qt.name as topic_name
            from quiz_bank_questions q
            join quiz_topics qt on qt.id = q.topic_id
            join dictionary_words dw on dw.id = q.dictionary_word_id
            left join lateral (
              select
                candidate.meaning,
                candidate.type,
                candidate.example,
                candidate.pronunciation
              from dictionary_words candidate
              where lower(candidate.word) = lower(dw.word)
                and candidate.meaning not ilike 'Needs Vietnamese review%%'
                and candidate.is_active = true
              order by
                case when candidate.difficulty_level = dw.difficulty_level then 0 else 1 end,
                candidate.updated_at desc
              limit 1
            ) translated on true
            where {' and '.join(where)}
              and (
                dw.meaning not ilike 'Needs Vietnamese review%%'
                or translated.meaning is not null
              )
              {learned_filter}
            )
            select distinct on (lemma_key)
              id,
              word,
              word_key,
              lemma_key,
              type,
              meaning,
              example,
              pronunciation,
              difficulty_level,
              topic_slug,
              topic_name
            from candidate_words
            order by lemma_key, case when word_key = lemma_key then 0 else 1 end, random()
            {limit_clause}
            """,
            (*params, *((user_id,) if not include_learned else ()), *limit_params),
        )

        words: list[dict[str, Any]] = []
        seen_lemmas: set[str] = set()
        for row in rows:
            lemma_key = str(row.get("lemma_key") or row.get("word") or "").strip().lower()
            if lemma_key in seen_lemmas:
                continue
            seen_lemmas.add(lemma_key)
            word_row = dict(row)
            word_row["type"] = infer_vocabulary_part_of_speech(
                str(word_row.get("word") or ""),
                topic_slug=str(word_row.get("topic_slug") or ""),
                part_of_speech=str(word_row.get("type") or ""),
            )
            if is_placeholder_vocabulary_example(word_row.get("example")) or is_low_quality_vocabulary_example(word_row.get("example")):
                word_row["example"] = build_vocabulary_example(
                    str(word_row.get("word") or ""),
                    topic_slug=str(word_row.get("topic_slug") or ""),
                    topic_name=str(word_row.get("topic_name") or ""),
                    part_of_speech=str(word_row.get("type") or ""),
                )
            words.append(word_row)
            if count is not None and len(words) >= count:
                break
        return words

    def build_vocabulary_flashcard_question(
        self,
        word: dict[str, Any],
        all_words: list[dict[str, Any]] | None = None,
        question_variant: str | None = None,
    ) -> dict[str, Any]:
        meaning = str(word.get("meaning") or "").strip()
        value = str(word.get("word") or "").strip()
        example = str(word.get("example") or "").strip()
        if is_placeholder_vocabulary_example(example):
            example = ""
        variants = ["meaning", "reverse", "pair_match"]
        variant = question_variant if question_variant in variants else random.choice(variants)

        if variant == "reverse":
            correct_text = value
            distractor_field = "word"
            question_text = f'Which English word means "{meaning}"?'
            subtype = "vocabulary_reverse"
        elif variant == "pair_match":
            correct_text = f"{value} = {meaning}"
            distractor_field = "word_meaning_pair"
            question_text = "Which word-meaning pair is correct?"
            subtype = "vocabulary_pair_match"
        else:
            correct_text = meaning
            distractor_field = "meaning"
            question_text = f'What does "{value}" mean?'
            subtype = "vocabulary_meaning"

        distractors: list[str] = []
        shuffled_words = list(all_words or [])
        random.shuffle(shuffled_words)
        for item in shuffled_words:
            if distractor_field == "word_meaning_pair":
                candidate_word = str(item.get("word") or "").strip()
                candidate_meaning = str(item.get("meaning") or "").strip()
                wrong_meanings = [
                    str(other.get("meaning") or "").strip()
                    for other in shuffled_words
                    if str(other.get("meaning") or "").strip()
                    and str(other.get("meaning") or "").strip() != candidate_meaning
                ]
                random.shuffle(wrong_meanings)
                candidate = f"{candidate_word} = {wrong_meanings[0]}" if candidate_word and wrong_meanings else ""
            else:
                candidate = str(item.get(distractor_field) or "").strip()
            if not candidate or candidate == correct_text or candidate in distractors:
                continue
            distractors.append(candidate)
            if len(distractors) >= 3:
                break

        options = [{"id": str(uuid4()), "text": correct_text, "optionText": correct_text, "isCorrect": True}]
        options.extend({"id": str(uuid4()), "text": item, "optionText": item, "isCorrect": False} for item in distractors[:3])
        random.shuffle(options)
        return {
            "id": str(uuid4()),
            "dictionaryWordId": str(word["id"]),
            "type": subtype,
            "skill": "vocabulary",
            "interactionType": "multiple_choice",
            "questionText": question_text,
            "frontText": value,
            "backText": meaning,
            "partOfSpeech": str(word.get("type") or "").strip(),
            "pronunciation": str(word.get("pronunciation") or "").strip(),
            "example": example,
            "correctAnswerText": correct_text,
            "explanation": example or f"{value} means {meaning}.",
            "options": options,
        }

    def build_mini_vocabulary_question(self, word: dict[str, Any], all_words: list[dict[str, Any]]) -> dict[str, Any] | None:
        meaning = str(word.get("meaning") or "").strip()
        value = str(word.get("word") or "").strip()
        example = str(word.get("example") or "").strip()
        if is_placeholder_vocabulary_example(example):
            example = ""
        if not meaning or not value:
            return None

        distractors: list[str] = []
        shuffled_words = list(all_words)
        random.shuffle(shuffled_words)
        for item in shuffled_words:
            candidate = str(item.get("meaning") or "").strip()
            if not candidate or candidate == meaning or candidate in distractors:
                continue
            distractors.append(candidate)
            if len(distractors) >= 3:
                break

        if len(distractors) < 3:
            return None

        options = [{"id": str(uuid4()), "text": meaning, "optionText": meaning, "isCorrect": True}]
        options.extend({"id": str(uuid4()), "text": item, "optionText": item, "isCorrect": False} for item in distractors[:3])
        random.shuffle(options)
        return {
            "id": str(uuid4()),
            "dictionaryWordId": str(word["id"]),
            "type": "mini_vocabulary",
            "skill": "vocabulary",
            "interactionType": "multiple_choice",
            "questionText": f'What does "{value}" mean?',
            "correctAnswerText": meaning,
            "explanation": example or f"{value} means {meaning}.",
            "options": options,
        }

    def apply_question_level_metadata(
        self,
        question: dict[str, Any],
        cefr_level: str,
        *,
        adaptive_path: bool = False,
    ) -> dict[str, Any]:
        payload = dict(question.get("questionPayload") or {})
        payload.setdefault("cefrLevel", cefr_level)
        if adaptive_path:
            payload["adaptivePath"] = True
        question["questionPayload"] = payload
        question["cefrLevel"] = cefr_level
        if adaptive_path:
            question["adaptivePath"] = True
        return question

    def build_bank_questions_from_rows(
        self,
        rows: list[dict[str, Any]],
        *,
        mode: str,
        cefr_level: str,
        adaptive_path: bool = False,
    ) -> list[dict[str, Any]]:
        if not rows:
            return []

        q_ids = [str(q["id"]) for q in rows]
        placeholders = ", ".join(["%s::uuid"] * len(q_ids))
        opts = postgres_db.fetch_all(
            f"select * from quiz_bank_options where question_id in ({placeholders}) order by order_index",
            tuple(q_ids),
        )
        options_by_question: dict[str, list[dict[str, Any]]] = {}
        for opt in opts:
            q_id = str(opt["question_id"])
            options_by_question.setdefault(q_id, []).append(
                {
                    "id": str(uuid4()),
                    "bankOptionId": str(opt["id"]),
                    "text": opt["option_text"],
                    "optionText": opt["option_text"],
                    "isCorrect": bool(opt["is_correct"]),
                }
            )

        questions: list[dict[str, Any]] = []
        for q in rows:
            options = options_by_question.get(str(q["id"]), [])
            if len(options) < 2:
                continue

            correct_opt = next((o for o in options if o["isCorrect"]), None)
            correct_answer = ""
            if correct_opt:
                correct_answer = correct_opt["text"]
            elif q.get("correct_answer_payload"):
                correct_answer = q["correct_answer_payload"].get("text", "")

            question_payload = dict(q.get("question_payload") or {})
            question_payload.setdefault("cefrLevel", cefr_level)
            if adaptive_path:
                question_payload["adaptivePath"] = True

            questions.append(
                {
                    "id": str(uuid4()),
                    "bankQuestionId": str(q["id"]),
                    "passageId": str(q["passage_id"]) if q.get("passage_id") else None,
                    "dictionaryWordId": str(q["dictionary_word_id"]) if q.get("dictionary_word_id") else None,
                    "type": q["subtype"] or q["skill"] or mode or "vocabulary",
                    "skill": q["skill"] or mode or "vocabulary",
                    "interactionType": q["interaction_type"] or "multiple_choice",
                    "questionText": q["question_text"],
                    "correctAnswerText": correct_answer,
                    "explanation": q["explanation"] or "",
                    "questionPayload": question_payload,
                    "correctAnswerPayload": q.get("correct_answer_payload") or {},
                    "cefrLevel": cefr_level,
                    "adaptivePath": adaptive_path,
                    "options": options,
                }
            )
        return questions

    def build_adaptive_vocabulary_questions(
        self,
        user_id: str,
        level_counts: dict[str, int],
        topic_id: str | None,
    ) -> list[dict[str, Any]]:
        questions: list[dict[str, Any]] = []
        distractor_cache: dict[str, list[dict[str, Any]]] = {}

        for level, requested_count in level_counts.items():
            safe_count = max(0, int(requested_count or 0))
            if safe_count <= 0:
                continue

            vocabulary_words = self.list_new_vocabulary_words(user_id, level, safe_count, topic_id, include_learned=False)
            if len(vocabulary_words) < safe_count:
                replay_words = self.list_new_vocabulary_words(
                    user_id,
                    level,
                    max(safe_count * 2, 8),
                    topic_id,
                    include_learned=True,
                )
                existing_ids = {str(word["id"]) for word in vocabulary_words}
                for word in replay_words:
                    if str(word["id"]) in existing_ids:
                        continue
                    vocabulary_words.append(word)
                    existing_ids.add(str(word["id"]))
                    if len(vocabulary_words) >= safe_count:
                        break

            if not vocabulary_words:
                continue

            distractor_words = distractor_cache.get(level)
            if distractor_words is None:
                distractor_words = self.list_new_vocabulary_words(
                    user_id,
                    level,
                    max(safe_count * 4, 16),
                    topic_id,
                    include_learned=True,
                )
                distractor_cache[level] = distractor_words

            if len(distractor_words) < 4:
                distractor_words = vocabulary_words

            for word in vocabulary_words[:safe_count]:
                question = self.build_vocabulary_flashcard_question(word, distractor_words)
                questions.append(self.apply_question_level_metadata(question, level, adaptive_path=True))

        random.shuffle(questions)
        return questions

    def build_adaptive_passage_questions(
        self,
        level_counts: dict[str, int],
        *,
        mode: str,
        topic_id: str | None,
        avoid_passage_ids: list[str] | None = None,
    ) -> tuple[list[dict[str, Any]], str | None, str | None, str | None, str | None]:
        positive_levels = {
            self.normalize_cefr_level(level): max(0, int(count or 0))
            for level, count in level_counts.items()
            if max(0, int(count or 0)) > 0
        }
        if not positive_levels:
            return [], None, None, None, None

        target_level = max(positive_levels, key=lambda level: CEFR_LEVELS.index(level))
        safe_count = max(1, sum(positive_levels.values()))

        def fetch_passage(excluded_ids: list[str]) -> dict[str, Any] | None:
            params: list[Any] = [target_level]
            topic_filter = ""
            if topic_id:
                topic_filter = "and rp.topic_id = %s::uuid"
                params.append(topic_id)
            avoid_filter = ""
            if excluded_ids:
                placeholders = ", ".join(["%s::uuid"] * len(excluded_ids))
                avoid_filter = f"and rp.id not in ({placeholders})"
                params.extend(excluded_ids)
            params.append(mode)
            return postgres_db.fetch_one(
                f"""
                select rp.*
                from reading_passages rp
                where rp.cefr_level = %s
                  {topic_filter}
                  {avoid_filter}
                  and exists (
                    select 1
                    from quiz_bank_questions q
                    where q.passage_id = rp.id
                      and q.skill = %s
                      and q.status = 'published'
                  )
                order by random()
                limit 1
                """,
                tuple(params),
            )

        avoid_ids = [str(item) for item in (avoid_passage_ids or []) if str(item or "").strip()]
        passage = fetch_passage(avoid_ids)
        if not passage and avoid_ids:
            passage = fetch_passage([])
        if not passage:
            return [], None, None, None, None

        rows = postgres_db.fetch_all(
            """
            select *
            from quiz_bank_questions
            where passage_id = %s::uuid
              and skill = %s
              and status = 'published'
            order by difficulty, subtype, id
            limit %s
            """,
            (passage["id"], mode, safe_count),
        )
        questions = self.build_bank_questions_from_rows(
            rows,
            mode=mode,
            cefr_level=target_level,
            adaptive_path=True,
        )
        if not questions:
            return [], None, None, None, None

        return (
            questions,
            passage.get("title") or f"{target_level} passage",
            passage.get("content") or None,
            passage.get("audio_text") or passage.get("content") or None,
            str(passage["id"]),
        )

    def persist_generated_quiz(
        self,
        user_id: str,
        *,
        questions: list[dict[str, Any]],
        mode: str | None,
        cefr_level: str | None,
        difficulty: str | None = None,
        passage_title: str | None = None,
        passage_content: str | None = None,
        passage_audio_text: str | None = None,
        adaptive_path: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        session_id = str(uuid4())
        expires_at = self.quiz_session_expires_at()
        title_mode = mode.capitalize() if mode else "Vocabulary"
        session_difficulty = difficulty or cefr_level or "mixed"

        with postgres_db.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    insert into quiz_sessions (id, user_id, title, difficulty, question_types, total_questions, created_at, expires_at)
                    values (%s::uuid, %s::uuid, %s, %s, %s, %s, now(), %s)
                    """,
                    (session_id, user_id, f"{title_mode} Quiz", session_difficulty, [], len(questions), expires_at),
                )
                question_values = []
                question_params: list[Any] = []
                option_values = []
                option_params: list[Any] = []
                for index, question in enumerate(questions, start=1):
                    question_payload = dict(question.get("questionPayload") or {})
                    if question.get("cefrLevel"):
                        question_payload.setdefault("cefrLevel", question.get("cefrLevel"))
                    if adaptive_path:
                        question_payload["adaptivePath"] = True
                    question["questionPayload"] = question_payload

                    question_values.append("(%s::uuid, %s::uuid, %s::uuid, %s, %s, %s, %s, %s, now(), %s::uuid, %s::uuid, %s, %s, %s, %s::jsonb, %s::jsonb)")
                    question_params.extend(
                        [
                            question["id"],
                            session_id,
                            question.get("dictionaryWordId"),
                            question["type"],
                            question["questionText"],
                            question["correctAnswerText"],
                            question.get("explanation") or "",
                            index,
                            question.get("bankQuestionId"),
                            question.get("passageId"),
                            question.get("skill"),
                            question.get("interactionType"),
                            question.get("type"),
                            json.dumps(question_payload, ensure_ascii=False),
                            json.dumps(question.get("correctAnswerPayload") or {}, ensure_ascii=False),
                        ]
                    )
                    for option_index, option in enumerate(question["options"], start=1):
                        option_values.append("(%s::uuid, %s::uuid, %s, %s, %s, now())")
                        option_params.extend([option["id"], question["id"], option["text"], option["isCorrect"], option_index])
                if question_values:
                    cursor.execute(
                        f"""
                        insert into quiz_session_questions (
                          id, session_id, dictionary_word_id, question_type, question_text,
                          correct_answer_text, explanation, order_index, created_at,
                          bank_question_id, passage_id, skill, interaction_type, subtype,
                          question_payload, correct_answer_payload
                        )
                        values {", ".join(question_values)}
                        """,
                        tuple(question_params),
                    )
                if option_values:
                    cursor.execute(
                        f"""
                        insert into quiz_session_options (id, session_question_id, option_text, is_correct, order_index, created_at)
                        values {", ".join(option_values)}
                        """,
                        tuple(option_params),
                    )
            connection.commit()

        self._generated_quiz_sessions[session_id] = {
            "user_id": user_id,
            "questions": deepcopy(questions),
            "adaptivePath": deepcopy(adaptive_path) if adaptive_path else None,
        }

        return {
            "id": session_id,
            "quizId": session_id,
            "submissionToken": self.create_quiz_submission_token(user_id, session_id, deepcopy(questions)),
            "expiresAt": expires_at.isoformat(),
            "title": f"{title_mode} Quiz",
            "description": f"Practice {mode if mode else 'vocabulary'} at {session_difficulty} level",
            "difficulty": session_difficulty,
            "topic": title_mode,
            "rewardXp": len(questions) * 2,
            "rewardCoin": len(questions) // 2,
            "rewardCoins": len(questions) // 2,
            "totalQuestions": len(questions),
            "mode": mode,
            "cefrLevel": cefr_level,
            "adaptivePath": adaptive_path,
            "passageTitle": passage_title,
            "passageContent": passage_content,
            "passageAudioText": passage_audio_text,
            "questions": [
                {
                    "id": question["id"],
                    "dictionaryWordId": question.get("dictionaryWordId"),
                    "passageId": question.get("passageId"),
                    "type": question["type"],
                    "skill": question.get("skill"),
                    "cefrLevel": question.get("cefrLevel") or (question.get("questionPayload") or {}).get("cefrLevel"),
                    "question": question["questionText"],
                    "questionText": question["questionText"],
                    "frontText": question.get("frontText"),
                    "backText": question.get("backText"),
                    "partOfSpeech": question.get("partOfSpeech"),
                    "pronunciation": question.get("pronunciation"),
                    "example": question.get("example"),
                    "explanation": question.get("explanation"),
                    "options": [{"id": option["id"], "text": option["text"], "optionText": option["text"]} for option in question["options"]],
                }
                for question in questions
            ],
        }

    def update_global_adaptive_path_after_attempt(
        self,
        user_id: str,
        adaptive_path: dict[str, Any],
        *,
        accuracy: int,
        correct: int,
        total: int,
        probe_accuracy: int | None,
        probe_correct: int,
        probe_total: int,
        action: str,
    ) -> dict[str, Any]:
        global_state = self.get_adaptive_path_state(user_id, ADAPTIVE_PATH_GLOBAL_MODE, None)
        global_state["totalAutoQuizzes"] = int(global_state.get("totalAutoQuizzes") or 0) + 1
        global_state["lastAccuracy"] = accuracy
        global_state["lastProbeAccuracy"] = probe_accuracy
        metadata = dict(global_state.get("metadata") or {})
        recent = list(metadata.get("recentResults") or [])
        recent.append(
            {
                "mode": self.normalize_adaptive_mode(adaptive_path.get("mode")),
                "topicId": adaptive_path.get("topicId"),
                "topicName": adaptive_path.get("selectedTopicName") or adaptive_path.get("topicName"),
                "passageId": adaptive_path.get("passageId"),
                "passageTitle": adaptive_path.get("passageTitle"),
                "baseCefr": adaptive_path.get("baseCefr"),
                "probeCefr": adaptive_path.get("probeCefr"),
                "accuracy": accuracy,
                "correct": correct,
                "total": total,
                "probeAccuracy": probe_accuracy,
                "probeCorrect": probe_correct,
                "probeTotal": probe_total,
                "action": action,
                "createdAt": utc_now(),
            }
        )
        metadata["recentResults"] = recent[-12:]
        global_state["metadata"] = metadata
        self.save_adaptive_path_state(global_state)
        return global_state

    def adaptive_passage_avoid_ids(self, state: dict[str, Any]) -> list[str]:
        mode = str(state.get("mode") or "").strip().lower()
        if mode not in {"reading", "listening"}:
            return []
        last_accuracy = state.get("lastAccuracy")
        if last_accuracy is None or float(last_accuracy) >= 60:
            return []

        metadata = dict(state.get("metadata") or {})
        recent = [item for item in list(metadata.get("recentResults") or []) if isinstance(item, dict)]
        avoid_ids: list[str] = []
        for item in reversed(recent):
            passage_id = str(item.get("passageId") or "").strip()
            if passage_id and passage_id not in avoid_ids:
                avoid_ids.append(passage_id)
            if len(avoid_ids) >= 3:
                break
        return avoid_ids

    def update_adaptive_path_after_attempt(
        self,
        user_id: str,
        adaptive_path: dict[str, Any] | None,
        details: list[dict[str, Any]],
    ) -> dict[str, Any] | None:
        if not adaptive_path or not adaptive_path.get("enabled") or not details:
            return None

        mode = adaptive_path.get("mode") or "vocabulary"
        topic_id = adaptive_path.get("topicId")
        state = self.get_adaptive_path_state(user_id, mode, topic_id)
        base_level = self.normalize_cefr_level(state.get("baseCefr"))
        probe_level = state.get("probeCefr") or self.next_cefr_level(base_level)
        current_ratio = float(state.get("probeRatio") or 0.0)
        ratio_index = min(range(len(ADAPTIVE_PROBE_RATIOS)), key=lambda index: abs(ADAPTIVE_PROBE_RATIOS[index] - current_ratio))

        total = len(details)
        correct = sum(1 for detail in details if detail.get("isCorrect"))
        accuracy = round((correct / total) * 100) if total else 0
        probe_details = [
            detail
            for detail in details
            if probe_level and self.normalize_cefr_level(detail.get("cefrLevel"), base_level) == probe_level
        ]
        probe_total = len(probe_details)
        probe_correct = sum(1 for detail in probe_details if detail.get("isCorrect"))
        probe_accuracy = round((probe_correct / probe_total) * 100) if probe_total else None

        strong = accuracy >= 80 and (probe_total == 0 or (probe_accuracy or 0) >= 75)
        weak = accuracy < 50 or (probe_total > 0 and (probe_accuracy or 0) < 40)
        action = "hold"

        if strong:
            state["strongStreak"] = int(state.get("strongStreak") or 0) + 1
            state["weakStreak"] = 0
            if not probe_level:
                action = "mastered_top_level"
            elif ratio_index == 0 and state["strongStreak"] >= 3:
                ratio_index = 1
                state["probeRatio"] = ADAPTIVE_PROBE_RATIOS[ratio_index]
                state["strongStreak"] = 0
                action = "start_probe"
            elif ratio_index in {1, 2} and probe_total > 0:
                ratio_index = min(ratio_index + 1, len(ADAPTIVE_PROBE_RATIOS) - 1)
                state["probeRatio"] = ADAPTIVE_PROBE_RATIOS[ratio_index]
                action = "increase_probe"
            elif ratio_index >= 3 and probe_total > 0:
                state["baseCefr"] = probe_level
                state["probeCefr"] = self.next_cefr_level(probe_level)
                state["probeRatio"] = 0.0
                state["strongStreak"] = 0
                action = "promote_level"
        elif weak:
            state["weakStreak"] = int(state.get("weakStreak") or 0) + 1
            state["strongStreak"] = 0
            if state["weakStreak"] >= 2 and ratio_index >= 2:
                ratio_index -= 1
                state["probeRatio"] = ADAPTIVE_PROBE_RATIOS[ratio_index]
                state["weakStreak"] = 0
                action = "reduce_probe"
            elif state["weakStreak"] >= 2 and ratio_index == 1 and accuracy < 30:
                state["probeRatio"] = 0.0
                state["weakStreak"] = 0
                action = "pause_probe"
        else:
            state["strongStreak"] = 0
            state["weakStreak"] = 0

        state["baseCefr"] = self.normalize_cefr_level(state.get("baseCefr"), base_level)
        state["probeCefr"] = state.get("probeCefr") or self.next_cefr_level(state["baseCefr"])
        state["totalAutoQuizzes"] = int(state.get("totalAutoQuizzes") or 0) + 1
        state["lastAccuracy"] = accuracy
        state["lastProbeAccuracy"] = probe_accuracy
        metadata = dict(state.get("metadata") or {})
        recent = list(metadata.get("recentResults") or [])
        recent.append(
            {
                "accuracy": accuracy,
                "correct": correct,
                "total": total,
                "probeAccuracy": probe_accuracy,
                "probeCorrect": probe_correct,
                "probeTotal": probe_total,
                "passageId": adaptive_path.get("passageId"),
                "passageTitle": adaptive_path.get("passageTitle"),
                "action": action,
                "createdAt": utc_now(),
            }
        )
        metadata["recentResults"] = recent[-5:]
        state["metadata"] = metadata
        self.save_adaptive_path_state(state)
        global_state = self.update_global_adaptive_path_after_attempt(
            user_id,
            adaptive_path,
            accuracy=accuracy,
            correct=correct,
            total=total,
            probe_accuracy=probe_accuracy,
            probe_correct=probe_correct,
            probe_total=probe_total,
            action=action,
        )

        next_plan = self.build_adaptive_level_plan(state, ADAPTIVE_QUIZ_DEFAULT_COUNT)
        messages = {
            "start_probe": "Buddy Path will add a few harder questions next time.",
            "increase_probe": "You handled the harder questions well, so the next quiz will include more of them.",
            "promote_level": "You are ready for the next CEFR level in Buddy Path.",
            "reduce_probe": "Buddy Path will keep the stretch lighter next time.",
            "pause_probe": "Buddy Path will pause harder questions for now and rebuild confidence.",
            "mastered_top_level": "You are already practicing at the highest available CEFR level.",
            "hold": "Buddy Path will keep the same mix until the signal is clearer.",
        }
        return {
            "enabled": True,
            "source": adaptive_path.get("source") or "rule",
            "mode": state["mode"],
            "selectedMode": state["mode"],
            "topicId": state.get("topicId"),
            "selectedTopicName": adaptive_path.get("selectedTopicName") or adaptive_path.get("topicName"),
            "reason": adaptive_path.get("reason"),
            "nodeTitle": adaptive_path.get("nodeTitle"),
            "baseCefr": state["baseCefr"],
            "probeCefr": state.get("probeCefr"),
            "probeRatio": float(state.get("probeRatio") or 0.0),
            "strongStreak": state.get("strongStreak", 0),
            "weakStreak": state.get("weakStreak", 0),
            "totalAutoQuizzes": state.get("totalAutoQuizzes", 0),
            "result": {
                "accuracy": accuracy,
                "correct": correct,
                "total": total,
                "probeAccuracy": probe_accuracy,
                "probeCorrect": probe_correct,
                "probeTotal": probe_total,
            },
            "action": action,
            "message": messages.get(action, messages["hold"]),
            "nextQuiz": {
                "count": next_plan["count"],
                "distribution": next_plan["distribution"],
                "summary": self.format_adaptive_plan_summary(next_plan["distribution"]),
            },
            "pathMap": self.build_adaptive_path_map(
                global_state,
                {
                    "mode": state["mode"],
                    "topicId": state.get("topicId"),
                    "topicName": adaptive_path.get("selectedTopicName") or adaptive_path.get("topicName"),
                    "nodeTitle": adaptive_path.get("nodeTitle"),
                },
            ),
        }

    def generate_adaptive_quiz(
        self,
        user_id: str,
        *,
        count: int | None,
        mode: str | None,
        topic_id: str | None,
    ) -> dict[str, Any]:
        safe_count = max(1, min(int(count or ADAPTIVE_QUIZ_DEFAULT_COUNT), 20))
        selection, source, _context, global_state = self.resolve_adaptive_path_selection(user_id, safe_count, mode, topic_id)
        safe_mode = self.normalize_adaptive_mode(selection.get("mode"))
        selected_topic_id = selection.get("topicId")
        state = self.get_adaptive_path_state(user_id, safe_mode, selected_topic_id)
        plan = self.build_adaptive_level_plan(state, safe_count)
        distribution = dict(plan["distribution"])
        questions: list[dict[str, Any]]
        passage_title: str | None = None
        passage_content: str | None = None
        passage_audio_text: str | None = None
        passage_id: str | None = None

        if safe_mode == "reading":
            questions, passage_title, passage_content, passage_audio_text, passage_id = self.build_adaptive_passage_questions(
                distribution,
                mode="reading",
                topic_id=selected_topic_id,
                avoid_passage_ids=self.adaptive_passage_avoid_ids(state),
            )
        elif safe_mode == "listening":
            questions, passage_title, passage_content, passage_audio_text, passage_id = self.build_adaptive_passage_questions(
                distribution,
                mode="listening",
                topic_id=selected_topic_id,
                avoid_passage_ids=self.adaptive_passage_avoid_ids(state),
            )
        else:
            safe_mode = "vocabulary"
            questions = self.build_adaptive_vocabulary_questions(user_id, distribution, selected_topic_id)

        if not questions:
            raise HTTPException(
                status_code=400,
                detail="Buddy Path could not find enough data for this topic yet. Please choose another topic or a fixed CEFR level.",
            )

        if len(questions) > safe_count:
            questions = questions[:safe_count]

        actual_distribution: dict[str, int] = {}
        for question in questions:
            level = self.normalize_cefr_level(question.get("cefrLevel"), plan["baseCefr"])
            actual_distribution[level] = actual_distribution.get(level, 0) + 1

        adaptive_path = {
            "enabled": True,
            "source": source,
            "mode": safe_mode,
            "selectedMode": safe_mode,
            "topicId": selected_topic_id,
            "selectedTopicName": selection.get("topicName"),
            "passageId": passage_id,
            "passageTitle": passage_title,
            "reason": selection.get("reason"),
            "nodeTitle": selection.get("nodeTitle") or selection.get("topicName"),
            "baseCefr": plan["baseCefr"],
            "probeCefr": plan["probeCefr"],
            "probeRatio": plan["probeRatio"],
            "strongStreak": state.get("strongStreak", 0),
            "weakStreak": state.get("weakStreak", 0),
            "totalAutoQuizzes": state.get("totalAutoQuizzes", 0),
            "nextQuiz": {
                "count": len(questions),
                "distribution": actual_distribution,
                "summary": self.format_adaptive_plan_summary(actual_distribution),
            },
            "pathMap": self.build_adaptive_path_map(global_state, selection),
            "message": "Buddy Path is checking whether you are ready for the next CEFR level.",
        }

        return self.persist_generated_quiz(
            user_id,
            questions=questions,
            mode=safe_mode,
            cefr_level=plan["baseCefr"],
            difficulty="adaptive",
            passage_title=passage_title,
            passage_content=passage_content,
            passage_audio_text=passage_audio_text,
            adaptive_path=adaptive_path,
        )

    def generate_quiz(
        self,
        user_id: str,
        count: int | None = None,
        difficulty: str = "beginner",
        question_types: list[str] | None = None,
        cefr_level: str | None = None,
        mode: str | None = None,
        topic_id: str | None = None,
        include_learned: bool = False,
        adaptive_path: bool = False,
    ) -> dict[str, Any]:
        if not self.use_postgres:
            quiz = self.format_quiz_detail(QUIZZES[0])
            expires_at = self.quiz_session_expires_at()
            quiz["quizId"] = quiz["id"]
            quiz["difficulty"] = difficulty
            quiz["totalQuestions"] = len(quiz.get("questions", []))
            quiz["expiresAt"] = expires_at.isoformat()
            self._generated_quiz_sessions[str(quiz["quizId"])] = {
                "user_id": user_id,
                "questions": deepcopy(quiz.get("questions", [])),
            }
            quiz["submissionToken"] = self.create_quiz_submission_token(user_id, str(quiz["quizId"]), deepcopy(quiz.get("questions", [])))
            return quiz

        if adaptive_path:
            return self.generate_adaptive_quiz(
                user_id,
                count=count or ADAPTIVE_QUIZ_DEFAULT_COUNT,
                mode=mode,
                topic_id=topic_id,
            )

        # Custom levels and skills from bank
        if cefr_level:
            questions: list[dict[str, Any]] = []
            passage_title = None
            passage_content = None
            passage_audio_text = None
            
            safe_cefr = cefr_level if cefr_level in {"A1", "A2", "B1", "B2"} else "A1"
            default_counts = {
                "listening": 5,
                "mini_vocabulary": 3,
                "reading": 5,
                "vocabulary": 20,
            }
            requested_count = count if count is not None else default_counts.get(mode or "vocabulary", 20)
            safe_count = max(1, min(requested_count, 500))
            
            if mode == "reading":
                passage_where = ["cefr_level = %s"]
                passage_params = [safe_cefr]
                if topic_id:
                    passage_where.append("topic_id = %s::uuid")
                    passage_params.append(topic_id)
                passage = postgres_db.fetch_one(
                    f"""
                    select *
                    from reading_passages rp
                    where {' and '.join(passage_where)}
                      and exists (
                        select 1
                        from quiz_bank_questions q
                        where q.passage_id = rp.id
                          and q.skill = 'reading'
                          and q.status = 'published'
                      )
                    order by random()
                    limit 1
                    """,
                    tuple(passage_params)
                )
                
                if passage:
                    passage_title = passage["title"]
                    passage_content = passage["content"]
                    bank_questions = postgres_db.fetch_all(
                        "select * from quiz_bank_questions where passage_id = %s::uuid and skill = 'reading' and status = 'published' order by difficulty, subtype, id limit %s",
                        (passage["id"], safe_count)
                    )
                else:
                    bank_questions = []
                
                if not bank_questions:
                    raise HTTPException(
                        status_code=400,
                        detail="Reading quiz bank is empty for this level/topic. Please seed reading quiz data.",
                    )
            elif mode == "listening":
                passage_where = ["cefr_level = %s"]
                passage_params = [safe_cefr]
                if topic_id:
                    passage_where.append("topic_id = %s::uuid")
                    passage_params.append(topic_id)
                passage = postgres_db.fetch_one(
                    f"""
                    select *
                    from reading_passages rp
                    where {' and '.join(passage_where)}
                      and exists (
                        select 1
                        from quiz_bank_questions q
                        where q.passage_id = rp.id
                          and q.skill = 'listening'
                          and q.status = 'published'
                      )
                    order by random()
                    limit 1
                    """,
                    tuple(passage_params)
                )

                if passage:
                    passage_title = passage["title"]
                    passage_content = passage["content"]
                    passage_audio_text = passage.get("audio_text") or passage["content"]
                    bank_questions = postgres_db.fetch_all(
                        "select * from quiz_bank_questions where passage_id = %s::uuid and skill = 'listening' and status = 'published' order by difficulty, subtype, id limit %s",
                        (passage["id"], safe_count)
                    )
                else:
                    bank_questions = []
                
                if not bank_questions:
                    raise HTTPException(
                        status_code=400,
                        detail="Listening quiz bank is empty for this level/topic. Please seed listening quiz data.",
                    )
            elif mode == "mini_vocabulary":
                vocabulary_words = self.list_new_vocabulary_words(user_id, safe_cefr, max(safe_count or 3, 12), topic_id, include_learned=include_learned)
                distractor_words = vocabulary_words
                if len(distractor_words) < 4:
                    distractor_words = self.list_new_vocabulary_words(
                        user_id,
                        safe_cefr,
                        max((safe_count or 3) * 8, 24),
                        topic_id,
                        include_learned=True,
                    )
                if not vocabulary_words and topic_id and not include_learned:
                    replay_words = self.list_new_vocabulary_words(user_id, safe_cefr, 1, topic_id, include_learned=True)
                    if replay_words:
                        raise HTTPException(
                            status_code=409,
                            detail={
                                "code": "VOCABULARY_TOPIC_LEVEL_MASTERED",
                                "message": "Bạn đã học thuộc hết chủ đề với level này rồi.",
                                "cefrLevel": safe_cefr,
                                "topicId": topic_id,
                            },
                        )
                questions = []
                used_word_ids: set[str] = set()
                for word in vocabulary_words:
                    if str(word["id"]) in used_word_ids:
                        continue
                    question = self.build_mini_vocabulary_question(word, distractor_words)
                    if not question:
                        continue
                    used_word_ids.add(str(word["id"]))
                    questions.append(question)
                    if len(questions) >= safe_count:
                        break
                bank_questions = []
            else:
                vocabulary_words = self.list_new_vocabulary_words(user_id, safe_cefr, safe_count, topic_id, include_learned=include_learned)
                if not vocabulary_words and topic_id and not include_learned:
                    replay_words = self.list_new_vocabulary_words(user_id, safe_cefr, 1, topic_id, include_learned=True)
                    if replay_words:
                        raise HTTPException(
                            status_code=409,
                            detail={
                                "code": "VOCABULARY_TOPIC_LEVEL_MASTERED",
                                "message": "Bạn đã học thuộc hết chủ đề với level này rồi.",
                                "cefrLevel": safe_cefr,
                                "topicId": topic_id,
                            },
                        )

                distractor_words = vocabulary_words
                if len(distractor_words) < 4:
                    distractor_words = self.list_new_vocabulary_words(
                        user_id,
                        safe_cefr,
                        max(safe_count, 4),
                        topic_id,
                        include_learned=True,
                    )
                questions = [self.build_vocabulary_flashcard_question(word, distractor_words) for word in vocabulary_words[:safe_count]]
                bank_questions = []
                if not questions:
                    raise HTTPException(status_code=400, detail="Vocabulary quiz bank is empty for this level/topic. Please choose another topic.")
                
            if mode not in {"listening", "reading", "vocabulary", "mini_vocabulary"} and not questions and not bank_questions:
                bank_questions = postgres_db.fetch_all(
                    "select * from quiz_bank_questions where skill = 'vocabulary' order by random() limit %s",
                    (safe_count,)
                )
            # Batch fetch all options in a single query to eliminate N+1 latency
            options_by_question: dict[str, list[dict[str, Any]]] = {}
            if bank_questions:
                q_ids = [str(q["id"]) for q in bank_questions]
                placeholders = ", ".join(["%s::uuid"] * len(q_ids))
                opts = postgres_db.fetch_all(
                    f"select * from quiz_bank_options where question_id in ({placeholders}) order by order_index",
                    tuple(q_ids)
                )
                for opt in opts:
                    q_id = str(opt["question_id"])
                    if q_id not in options_by_question:
                        options_by_question[q_id] = []
                    options_by_question[q_id].append({
                        "id": str(uuid4()), # Generate unique ID for this session option
                        "bankOptionId": str(opt["id"]),
                        "text": opt["option_text"],
                        "optionText": opt["option_text"],
                        "isCorrect": bool(opt["is_correct"])
                    })
                if mode in {"listening", "reading"}:
                    bank_questions = [q for q in bank_questions if len(options_by_question.get(str(q["id"]), [])) >= 2]
                    if not bank_questions:
                        raise HTTPException(
                            status_code=400,
                            detail=f"{mode.capitalize()} quiz bank has no answer options. Please reseed quiz data.",
                        )

            for q in bank_questions:
                options = options_by_question.get(str(q["id"]), [])
                
                correct_answer = ""
                correct_opt = next((o for o in options if o["isCorrect"]), None)
                if correct_opt:
                    correct_answer = correct_opt["text"]
                elif q.get("correct_answer_payload"):
                    correct_answer = q["correct_answer_payload"].get("text", "")
                
                questions.append({
                    "id": str(uuid4()), # Generate unique ID for this session question
                    "bankQuestionId": str(q["id"]),
                    "passageId": str(q["passage_id"]) if q.get("passage_id") else None,
                    "dictionaryWordId": str(q["dictionary_word_id"]) if q.get("dictionary_word_id") else None,
                    "type": q["subtype"] or q["skill"] or "vocabulary",
                    "skill": q["skill"] or mode or "vocabulary",
                    "interactionType": q["interaction_type"] or "multiple_choice",
                    "questionText": q["question_text"],
                    "correctAnswerText": correct_answer,
                    "explanation": q["explanation"] or "",
                    "questionPayload": q.get("question_payload") or {},
                    "correctAnswerPayload": q.get("correct_answer_payload") or {},
                    "options": options
                })
        else:
            # Fallback to old dictionary generation
            allowed_types = {"meaning", "reverse", "pronunciation", "type", "fill_blank"}
            requested_types = [item for item in (question_types or []) if item in allowed_types] or ["meaning", "reverse"]
            safe_count = max(1, min(count, 500)) if count is not None else None
            safe_difficulty = difficulty if difficulty in {"beginner", "elementary", "intermediate", "advanced", "mixed"} else "mixed"

            params: list[Any] = []
            where = ["is_active = true"]
            if safe_difficulty != "mixed":
                where.append("difficulty_level = %s")
                params.append(safe_difficulty)
            limit_clause = "limit %s" if safe_count is not None else ""
            limit_params = (safe_count * 4,) if safe_count is not None else ()
            words = postgres_db.fetch_all(
                f"""
                select *
                from dictionary_words
                where {' and '.join(where)}
                order by random()
                {limit_clause}
                """,
                (*params, *limit_params),
            )
            if not words:
                raise HTTPException(status_code=400, detail="Dictionary is empty. Please import dictionary data first.")

            all_words = postgres_db.fetch_all("select * from dictionary_words where is_active = true order by random() limit 500")
            questions = []
            used_word_ids: set[str] = set()
            for word in words:
                if str(word["id"]) in used_word_ids:
                    continue
                available_types = self.available_question_types(word, requested_types)
                random.shuffle(available_types)
                for question_type in available_types:
                    question = self.build_dictionary_question(word, question_type, all_words)
                    if question:
                        used_word_ids.add(str(word["id"]))
                        questions.append(question)
                        break
                if safe_count is not None and len(questions) >= safe_count:
                    break

            if not questions:
                raise HTTPException(status_code=400, detail="Dictionary is empty. Please import dictionary data first.")
            passage_title = None
            passage_content = None

        if cefr_level and mode in {"reading", "listening"}:
            random.shuffle(questions)

        session_id = str(uuid4())
        expires_at = self.quiz_session_expires_at()
        with postgres_db.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    insert into quiz_sessions (id, user_id, title, difficulty, question_types, total_questions, created_at, expires_at)
                    values (%s::uuid, %s::uuid, %s, %s, %s, %s, now(), %s)
                    """,
                    (session_id, user_id, f"{mode.capitalize() if mode else 'Vocabulary'} Quiz", cefr_level or "mixed", [], len(questions), expires_at),
                )
                question_values = []
                question_params: list[Any] = []
                option_values = []
                option_params: list[Any] = []
                for index, question in enumerate(questions, start=1):
                    question_values.append("(%s::uuid, %s::uuid, %s::uuid, %s, %s, %s, %s, %s, now(), %s::uuid, %s::uuid, %s, %s, %s, %s::jsonb, %s::jsonb)")
                    question_params.extend(
                        [
                            question["id"],
                            session_id,
                            question["dictionaryWordId"],
                            question["type"],
                            question["questionText"],
                            question["correctAnswerText"],
                            question["explanation"],
                            index,
                            question.get("bankQuestionId"),
                            question.get("passageId"),
                            question.get("skill"),
                            question.get("interactionType"),
                            question.get("type"),
                            json.dumps(question.get("questionPayload") or {}),
                            json.dumps(question.get("correctAnswerPayload") or {}),
                        ]
                    )
                    for option_index, option in enumerate(question["options"], start=1):
                        option_values.append("(%s::uuid, %s::uuid, %s, %s, %s, now())")
                        option_params.extend([option["id"], question["id"], option["text"], option["isCorrect"], option_index])
                if question_values:
                    cursor.execute(
                        f"""
                        insert into quiz_session_questions (
                          id, session_id, dictionary_word_id, question_type, question_text,
                          correct_answer_text, explanation, order_index, created_at,
                          bank_question_id, passage_id, skill, interaction_type, subtype,
                          question_payload, correct_answer_payload
                        )
                        values {", ".join(question_values)}
                        """,
                        tuple(question_params),
                    )
                if option_values:
                    cursor.execute(
                        f"""
                        insert into quiz_session_options (id, session_question_id, option_text, is_correct, order_index, created_at)
                        values {", ".join(option_values)}
                        """,
                        tuple(option_params),
                    )
            connection.commit()
        self._generated_quiz_sessions[session_id] = {
            "user_id": user_id,
            "questions": deepcopy(questions),
        }

        return {
            "id": session_id,
            "quizId": session_id,
            "submissionToken": self.create_quiz_submission_token(user_id, session_id, deepcopy(questions)),
            "expiresAt": expires_at.isoformat(),
            "title": f"{mode.capitalize() if mode else 'Vocabulary'} Quiz",
            "description": f"Practice {mode if mode else 'vocabulary'} at {cefr_level or 'mixed'} level",
            "difficulty": cefr_level or "mixed",
            "topic": mode.capitalize() if mode else "Vocabulary",
            "rewardXp": len(questions) * 2,
            "rewardCoin": len(questions) // 2,
            "rewardCoins": len(questions) // 2,
            "totalQuestions": len(questions),
            "mode": mode,
            "cefrLevel": cefr_level,
            "passageTitle": passage_title,
            "passageContent": passage_content,
            "passageAudioText": passage_audio_text,
            "questions": [
                {
                    "id": question["id"],
                    "dictionaryWordId": question["dictionaryWordId"],
                    "passageId": question.get("passageId"),
                    "type": question["type"],
                    "question": question["questionText"],
                    "questionText": question["questionText"],
                    "frontText": question.get("frontText"),
                    "backText": question.get("backText"),
                    "partOfSpeech": question.get("partOfSpeech"),
                    "pronunciation": question.get("pronunciation"),
                    "example": question.get("example"),
                    "explanation": question.get("explanation"),
                    "options": [{"id": option["id"], "text": option["text"], "optionText": option["text"]} for option in question["options"]],
                }
                for question in questions
            ],
        }


    def _score_generated_quiz_snapshot(self, quiz_id: str, session_snapshot: dict[str, Any], answers: list[dict[str, str]]) -> dict[str, Any]:
        answer_map = {answer["questionId"]: answer["selectedOptionId"] for answer in answers}
        questions = session_snapshot.get("questions", [])
        if len(answer_map) != len(questions):
            raise HTTPException(status_code=400, detail="Please answer all questions before submitting")

        details: list[dict[str, Any]] = []
        correct_count = 0
        for question in questions:
            question_id = str(question["id"])
            selected_id = answer_map.get(question_id)
            options = question.get("options", [])
            selected = next((option for option in options if str(option["id"]) == str(selected_id)), None)
            correct_option = next((option for option in options if option.get("isCorrect")), None)
            if not selected or not correct_option:
                raise HTTPException(status_code=400, detail=f"Invalid answer for question {question_id}")
            is_correct = bool(selected.get("isCorrect"))
            correct_count += 1 if is_correct else 0
            details.append(
                {
                    "questionId": question_id,
                    "questionText": question.get("questionText") or question.get("question") or "",
                    "selectedOptionId": str(selected["id"]),
                    "selectedOptionText": selected.get("text") or selected.get("optionText") or "",
                    "selectedAnswer": selected.get("text") or selected.get("optionText") or "",
                    "correctOptionId": str(correct_option["id"]),
                    "correctOptionText": correct_option.get("text") or correct_option.get("optionText") or "",
                    "correctAnswer": correct_option.get("text") or correct_option.get("optionText") or "",
                    "isCorrect": is_correct,
                    "explanation": question.get("explanation") or "",
                    "skill": question.get("skill") or "",
                    "cefrLevel": question.get("cefrLevel") or (question.get("questionPayload") or {}).get("cefrLevel"),
                }
            )

        total = len(questions)
        percentage = round((correct_count / total) * 100) if total else 0
        earned_xp = correct_count * 2 + (5 if percentage == 100 else 0)
        earned_coins = correct_count // 2 + (2 if percentage == 100 else 0)
        return {
            "correct_count": correct_count,
            "details": details,
            "earned_coins": earned_coins,
            "earned_xp": earned_xp,
            "percentage": percentage,
            "total": total,
        }

    def _quiz_proficiency_skills(self, details: list[dict[str, Any]]) -> list[str]:
        raw_skills = {str(detail.get("skill") or "").strip().lower() for detail in details}
        if not raw_skills:
            raw_skills = {"vocabulary"}

        skills: set[str] = set()
        for skill in raw_skills:
            if skill == "listening":
                skills.add("reading")
            elif skill in {"grammar", "reading", "vocabulary"}:
                skills.add(skill)

        return sorted(skills or {"vocabulary"})

    def update_quiz_proficiency_safely(self, user_id: str, details: list[dict[str, Any]]) -> None:
        if not self.use_postgres or not details:
            return

        try:
            from backend.proficiency.service import calculate_elo_update, elo_to_cefr

            skills = self._quiz_proficiency_skills(details)
            with postgres_db.connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        select skill, elo_rating, total_answers, correct_answers
                        from user_proficiency
                        where user_id = %s::uuid and skill = any(%s)
                        """,
                        (user_id, skills),
                    )
                    rows_by_skill = {str(row["skill"]): row for row in cursor.fetchall()}
                    updates = []
                    for skill in skills:
                        row = rows_by_skill.get(skill)
                        elo = float(row["elo_rating"]) if row else 500.0
                        total_answers = int(row["total_answers"]) if row else 0
                        correct_answers = int(row["correct_answers"]) if row else 0

                        for detail in details:
                            is_correct = bool(detail["isCorrect"])
                            cefr_level = self.normalize_cefr_level(detail.get("cefrLevel"), "A1")
                            question_difficulty = CEFR_ELO_DIFFICULTY.get(cefr_level, 500.0)
                            elo = calculate_elo_update(elo, question_difficulty, is_correct, total_answers)
                            total_answers += 1
                            if is_correct:
                                correct_answers += 1

                        updates.append((user_id, skill, elo, elo_to_cefr(elo), total_answers, correct_answers))

                    cursor.executemany(
                        """
                        insert into user_proficiency (user_id, skill, elo_rating, cefr_level, total_answers, correct_answers)
                        values (%s::uuid, %s, %s, %s, %s, %s)
                        on conflict (user_id, skill) do update set
                        elo_rating = excluded.elo_rating,
                        cefr_level = excluded.cefr_level,
                        total_answers = excluded.total_answers,
                        correct_answers = excluded.correct_answers,
                        last_updated_at = now()
                        """,
                        updates,
                    )
                connection.commit()
        except Exception as e:
            logger.error(f"Failed to update proficiency: {e}")

    def build_scored_attempt_payload(
        self,
        attempt_id: str,
        user_id: str,
        quiz_id: str,
        details: list[dict[str, Any]],
        correct_count: int,
        total: int,
        earned_xp: int,
        earned_coins: int,
        percentage: int,
        adaptive_path: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        payload = {
            "id": attempt_id,
            "attemptId": attempt_id,
            "userId": str(user_id),
            "quizId": quiz_id,
            "score": correct_count,
            "totalQuestions": total,
            "correctAnswers": correct_count,
            "earnedXp": earned_xp,
            "earnedCoins": earned_coins,
            "percentage": percentage,
            "answers": details,
            "createdAt": utc_now(),
        }
        if adaptive_path:
            payload["adaptivePath"] = adaptive_path
        return payload

    def apply_quiz_rewards_safely(
        self,
        user_id: str,
        attempt_id: str,
        earned_xp: int,
        earned_coins: int,
        correct_count: int,
        attempt_payload: dict[str, Any] | None = None,
        background_tasks: Any | None = None,
    ) -> dict[str, Any]:
        try:
            if self.use_postgres:
                reference_dt = datetime.now(timezone.utc)
                has_daily_columns = self.postgres_column_exists("user_stats", "streak_count")
                has_streak_control_columns = self.postgres_column_exists("user_stats", "streak_goal")
                has_streak_pricing_columns = self.postgres_column_exists("user_stats", "streak_freeze_purchase_count")
                self._invalidate_user_caches(user_id)
                with postgres_db.connect() as connection:
                    with connection.cursor() as cursor:
                        cursor.execute("select * from user_stats where user_id = %s::uuid for update", (user_id,))
                        row = cursor.fetchone()
                        if not row:
                            self._ensure_user_defaults_postgres_cached(user_id, cursor)
                            cursor.execute("select * from user_stats where user_id = %s::uuid for update", (user_id,))
                            row = cursor.fetchone()
                        if not row:
                            raise HTTPException(status_code=404, detail="User stats not found")

                        previous_stats = self.normalize_stats_row(dict(row))
                        daily_result = (
                            self._resolve_daily_check_in(previous_stats, reference_dt)
                            if has_daily_columns
                            else self._resolve_legacy_daily_check_in(previous_stats, reference_dt)
                        )
                        base_stats = self.normalize_stats_row(daily_result["stats"])
                        updated_stats = self.normalize_stats_row(
                            {
                                **base_stats,
                                "xp": base_stats["xp"] + earned_xp,
                                "coins": base_stats["coins"] + earned_coins,
                                "total_quizzes": base_stats.get("total_quizzes", 0) + 1,
                                "total_correct_answers": base_stats.get("total_correct_answers", 0) + correct_count,
                                "last_active_at": reference_dt.isoformat(),
                            }
                        )

                        assignments = [
                            "xp = %s",
                            "coins = %s",
                            "streak = %s",
                            "total_quizzes = %s",
                            "total_correct_answers = %s",
                            "last_active_at = %s",
                        ]
                        params: list[Any] = [
                            updated_stats["xp"],
                            updated_stats["coins"],
                            updated_stats["streak"],
                            updated_stats.get("total_quizzes", 0),
                            updated_stats.get("total_correct_answers", 0),
                            updated_stats.get("last_active_at"),
                        ]
                        if has_daily_columns:
                            assignments.extend(["streak_count = %s", "last_streak_date = %s", "last_login_reward_date = %s"])
                            params.extend([
                                updated_stats["streak_count"],
                                updated_stats.get("last_streak_date"),
                                updated_stats.get("last_login_reward_date"),
                            ])
                        if has_streak_control_columns:
                            assignments.extend(["streak_goal = %s", "streak_freezes = %s", "streak_freeze_auto_apply = %s"])
                            params.extend([
                                updated_stats["streak_goal"],
                                updated_stats["streak_freezes"],
                                updated_stats["streak_freeze_auto_apply"],
                            ])
                        if has_streak_pricing_columns:
                            assignments.append("streak_freeze_purchase_count = %s")
                            params.append(updated_stats["streak_freeze_purchase_count"])
                        cursor.execute(
                            f"update user_stats set {', '.join(assignments)}, updated_at = now() where user_id = %s::uuid",
                            (*params, user_id),
                        )
                    connection.commit()

                if background_tasks is not None:
                    background_tasks.add_task(self.increment_missions, user_id, "quiz_completed", 1)
                    background_tasks.add_task(self.unlock_achievements, user_id)
                else:
                    try:
                        self.increment_missions(user_id, "quiz_completed", 1)
                        self.unlock_achievements(user_id)
                    except Exception as mission_error:
                        logger.warning("quiz_mission_update_failed", extra={"error": repr(mission_error), "user_id": user_id})

                response = dict(attempt_payload) if attempt_payload is not None else self.format_attempt(attempt_id)
                response["userStats"] = self.format_stats_for_ui(updated_stats)
                response["levelUp"] = self.build_level_up_payload(previous_stats, updated_stats)
                response["dailyCheckIn"] = daily_result["dailyCheckIn"]
                return response

            previous_stats = self.get_stats(user_id)
            daily_result = self.apply_daily_check_in(user_id)
            base_stats = self.normalize_stats_row(daily_result["stats"])
            updated_stats = self.update_stats(
                user_id,
                {
                    "xp": base_stats["xp"] + earned_xp,
                    "coins": base_stats["coins"] + earned_coins,
                    "total_quizzes": base_stats.get("total_quizzes", 0) + 1,
                    "total_correct_answers": base_stats.get("total_correct_answers", 0) + correct_count,
                    "last_active_at": utc_now(),
                },
            )
            self.increment_missions(user_id, "quiz_completed", 1)
            response = dict(attempt_payload) if attempt_payload is not None else self.format_attempt(attempt_id)
            response["userStats"] = self.format_stats_for_ui(updated_stats)
            response["levelUp"] = self.build_level_up_payload(previous_stats, updated_stats)
            response["dailyCheckIn"] = daily_result["dailyCheckIn"]
            return response
        except Exception as exc:
            logger.warning(
                "quiz_reward_update_failed",
                extra={"attempt_id": attempt_id, "error": repr(exc), "user_id": user_id},
            )
            return attempt_payload if attempt_payload is not None else self.format_attempt(attempt_id)

    def create_quiz_submission_token(self, user_id: str, quiz_id: str, questions: list[dict[str, Any]]) -> str:
        payload = {
            "purpose": "quiz_submission",
            "sub": str(user_id),
            "quiz_id": str(quiz_id),
            "questions": questions,
            "exp": datetime.now(timezone.utc) + timedelta(hours=2),
        }
        return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)

    def read_quiz_submission_token(self, user_id: str, quiz_id: str, submission_token: str | None) -> dict[str, Any] | None:
        if not submission_token:
            return None
        try:
            payload = jwt.decode(submission_token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        except jwt.PyJWTError:
            return None
        if payload.get("purpose") != "quiz_submission":
            return None
        if str(payload.get("sub")) != str(user_id) or str(payload.get("quiz_id")) != str(quiz_id):
            return None
        questions = payload.get("questions")
        if not isinstance(questions, list) or not questions:
            return None
        return {"user_id": user_id, "questions": questions}

    def restore_quiz_session_from_snapshot(self, cursor: Any, user_id: str, quiz_id: str, session_snapshot: dict[str, Any]) -> None:
        questions = session_snapshot.get("questions", [])
        if not questions:
            return

        cursor.execute(
            """
            insert into quiz_sessions (id, user_id, title, difficulty, question_types, total_questions, created_at, expires_at)
            values (%s::uuid, %s::uuid, %s, %s, %s, %s, now(), %s)
            on conflict (id) do nothing
            """,
            (quiz_id, user_id, "Vocabulary Quiz", "mixed", [], len(questions), self.quiz_session_expires_at()),
        )

        question_values = []
        question_params: list[Any] = []
        option_values = []
        option_params: list[Any] = []
        for index, question in enumerate(questions, start=1):
            options = question.get("options", [])
            correct_option = next((option for option in options if option.get("isCorrect")), None)
            dictionary_word_id = question.get("dictionaryWordId")
            if not correct_option:
                return
            question_values.append("(%s::uuid, %s::uuid, %s::uuid, %s, %s, %s, %s, %s, now(), %s::uuid, %s::uuid, %s, %s, %s, %s::jsonb, %s::jsonb)")
            question_params.extend(
                [
                    question["id"],
                    quiz_id,
                    dictionary_word_id,
                    question.get("type") or "meaning",
                    question.get("questionText") or question.get("question") or "",
                    correct_option.get("text") or correct_option.get("optionText") or "",
                    question.get("explanation") or "",
                    index,
                    question.get("bankQuestionId"),
                    question.get("passageId"),
                    question.get("skill"),
                    question.get("interactionType"),
                    question.get("type") or "meaning",
                    json.dumps(question.get("questionPayload") or {}),
                    json.dumps(question.get("correctAnswerPayload") or {}),
                ]
            )
            for option_index, option in enumerate(options, start=1):
                option_values.append("(%s::uuid, %s::uuid, %s, %s, %s, now())")
                option_params.extend([option["id"], question["id"], option.get("text") or option.get("optionText") or "", bool(option.get("isCorrect")), option_index])

        if question_values:
            cursor.execute(
                f"""
                insert into quiz_session_questions (
                  id, session_id, dictionary_word_id, question_type, question_text,
                  correct_answer_text, explanation, order_index, created_at,
                  bank_question_id, passage_id, skill, interaction_type, subtype,
                  question_payload, correct_answer_payload
                )
                values {", ".join(question_values)}
                on conflict (id) do nothing
                """,
                tuple(question_params),
            )
        if option_values:
            cursor.execute(
                f"""
                insert into quiz_session_options (id, session_question_id, option_text, is_correct, order_index, created_at)
                values {", ".join(option_values)}
                on conflict (id) do nothing
                """,
                tuple(option_params),
            )

    def available_question_types(self, word: dict[str, Any], requested_types: list[str]) -> list[str]:
        available = []
        for question_type in requested_types:
            if question_type == "pronunciation" and not word.get("pronunciation"):
                continue
            if question_type == "type" and not word.get("type"):
                continue
            if question_type == "fill_blank" and not self.example_contains_word(word):
                continue
            available.append(question_type)
        return available

    def example_contains_word(self, word: dict[str, Any]) -> bool:
        example = str(word.get("example") or "")
        value = str(word.get("word") or "")
        if not example or not value:
            return False
        return re.search(rf"\b{re.escape(value)}\b", example, flags=re.IGNORECASE) is not None

    def build_dictionary_question(self, word: dict[str, Any], question_type: str, all_words: list[dict[str, Any]]) -> dict[str, Any] | None:
        correct = self.correct_answer_for(word, question_type)
        if not correct:
            return None
        distractors = self.dictionary_distractors(word, question_type, correct, all_words)
        if len(distractors) < 3:
            return None
        options = [{"id": str(uuid4()), "text": correct, "isCorrect": True}]
        options.extend({"id": str(uuid4()), "text": item, "isCorrect": False} for item in distractors[:3])
        random.shuffle(options)
        return {
            "id": str(uuid4()),
            "dictionaryWordId": str(word["id"]),
            "type": question_type,
            "questionText": self.question_text_for(word, question_type),
            "correctAnswerText": correct,
            "explanation": self.explanation_for(word, question_type),
            "options": options,
        }

    def correct_answer_for(self, word: dict[str, Any], question_type: str) -> str:
        if question_type == "meaning":
            return str(word.get("meaning") or "").strip()
        if question_type in {"reverse", "fill_blank"}:
            return str(word.get("word") or "").strip()
        if question_type == "pronunciation":
            return str(word.get("pronunciation") or "").strip()
        if question_type == "type":
            return str(word.get("type") or "").strip()
        return ""

    def question_text_for(self, word: dict[str, Any], question_type: str) -> str:
        if question_type == "meaning":
            return f'What does "{word["word"]}" mean?'
        if question_type == "reverse":
            return f'Which word means "{word["meaning"]}"?'
        if question_type == "pronunciation":
            return f'What is the pronunciation of "{word["word"]}"?'
        if question_type == "type":
            return f'What type of word is "{word["word"]}"?'
        if question_type == "fill_blank":
            blanked = re.sub(rf"\b{re.escape(str(word['word']))}\b", "_____", str(word.get("example") or ""), count=1, flags=re.IGNORECASE)
            return f"Complete the sentence: {blanked}"
        return str(word["word"])

    def explanation_for(self, word: dict[str, Any], question_type: str) -> str:
        if question_type == "meaning":
            return f'{word["word"]} means {word["meaning"]}.'
        if question_type == "reverse":
            return f'{word["meaning"]} means {word["word"]}.'
        if question_type == "pronunciation":
            return f'The pronunciation of {word["word"]} is {word["pronunciation"]}.'
        if question_type == "type":
            return f'{word["word"]} is marked as {word["type"]}.'
        if question_type == "fill_blank":
            return f'The missing word is {word["word"]}.'
        return ""

    def dictionary_distractors(self, word: dict[str, Any], question_type: str, correct: str, all_words: list[dict[str, Any]]) -> list[str]:
        preferred = [
            item
            for item in all_words
            if str(item["id"]) != str(word["id"])
            and (item.get("type") == word.get("type") or item.get("difficulty_level") == word.get("difficulty_level"))
        ]
        fallback = [item for item in all_words if str(item["id"]) != str(word["id"])]
        choices: list[str] = []
        for pool in (preferred, fallback):
            random.shuffle(pool)
            for item in pool:
                value = self.correct_answer_for(item, question_type)
                if value and value != correct and value not in choices:
                    choices.append(value)
                if len(choices) >= 3:
                    return choices
        return choices

    def submit_generated_attempt(
        self,
        user_id: str,
        quiz_id: str,
        answers: list[dict[str, str]],
        submission_token: str | None = None,
        background_tasks: Any | None = None,
    ) -> dict[str, Any]:
        return self.submit_quiz_session_attempt(user_id, quiz_id, answers, submission_token, background_tasks)

    def submit_quiz_session_attempt(
        self,
        user_id: str,
        quiz_id: str,
        answers: list[dict[str, str]],
        submission_token: str | None = None,
        background_tasks: Any | None = None,
    ) -> dict[str, Any]:
        answer_map = {answer["questionId"]: answer["selectedOptionId"] for answer in answers}
        details = []
        correct_count = 0

        session_snapshot = self._generated_quiz_sessions.get(str(quiz_id))
        if session_snapshot and str(session_snapshot.get("user_id")) == str(user_id):
            scored = self._score_generated_quiz_snapshot(quiz_id, session_snapshot, answers)
            details = scored["details"]
            correct_count = scored["correct_count"]
            total = scored["total"]
            percentage = scored["percentage"]
            earned_xp = scored["earned_xp"]
            earned_coins = scored["earned_coins"]
            attempt_id = str(uuid4())

            if self.use_postgres:
                postgres_db.execute(
                    """
                    insert into quiz_attempts (id, user_id, quiz_id, score, total_questions, correct_answers, earned_xp, earned_coins, percentage, created_at)
                    values (%s::uuid, %s::uuid, %s, %s, %s, %s, %s, %s, %s, now())
                    """,
                    (attempt_id, user_id, quiz_id, correct_count, total, correct_count, earned_xp, earned_coins, percentage),
                )
                if details:
                    values_sql = ", ".join(["(%s::uuid, %s, %s, %s, now())"] * len(details))
                    params = tuple(
                        value
                        for detail in details
                        for value in (attempt_id, detail["questionId"], detail["selectedOptionId"], detail["isCorrect"])
                    )
                    postgres_db.execute(
                        f"""
                        insert into quiz_attempt_answers (attempt_id, question_id, selected_option_id, is_correct, created_at)
                        values {values_sql}
                        """,
                        params,
                    )
            else:
                self._attempts[attempt_id] = {
                    "id": attempt_id,
                    "user_id": user_id,
                    "quiz_id": quiz_id,
                    "score": correct_count,
                    "total_questions": total,
                    "correct_answers": correct_count,
                    "earned_xp": earned_xp,
                    "earned_coins": earned_coins,
                    "percentage": percentage,
                    "created_at": utc_now(),
                }
                self._attempt_answers[attempt_id] = details

            self._generated_quiz_sessions.pop(str(quiz_id), None)
            
            if background_tasks is not None:
                background_tasks.add_task(self.update_quiz_proficiency_safely, user_id, details)
            else:
                self.update_quiz_proficiency_safely(user_id, details)

            adaptive_result = self.update_adaptive_path_after_attempt(
                user_id,
                session_snapshot.get("adaptivePath") if isinstance(session_snapshot, dict) else None,
                details,
            )

            attempt_payload = self.build_scored_attempt_payload(
                attempt_id,
                user_id,
                quiz_id,
                details,
                correct_count,
                total,
                earned_xp,
                earned_coins,
                percentage,
                adaptive_result,
            )
            return self.apply_quiz_rewards_safely(user_id, attempt_id, earned_xp, earned_coins, correct_count, attempt_payload, background_tasks)

        with postgres_db.connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute("select * from quiz_sessions where id = %s::uuid and user_id = %s::uuid", (quiz_id, user_id))
                session = cursor.fetchone()
                if not session:
                    token_snapshot = self.read_quiz_submission_token(user_id, quiz_id, submission_token)
                    if token_snapshot:
                        self.restore_quiz_session_from_snapshot(cursor, user_id, quiz_id, token_snapshot)
                        cursor.execute("select * from quiz_sessions where id = %s::uuid and user_id = %s::uuid", (quiz_id, user_id))
                        session = cursor.fetchone()
                if not session:
                    raise HTTPException(
                        status_code=status.HTTP_410_GONE,
                        detail={
                            "message": "Quiz session expired. Please generate a new quiz before submitting.",
                            "code": "QUIZ_SESSION_EXPIRED",
                            "quizId": quiz_id,
                        },
                    )
                cursor.execute(
                    """
                    select
                      q.id as question_id,
                      q.question_text,
                      q.explanation,
                      q.question_payload,
                      q.order_index,
                      o.id as option_id,
                      o.option_text,
                      o.is_correct,
                      q.skill,
                      o.order_index as option_order_index
                    from quiz_session_questions q
                    join quiz_session_options o on o.session_question_id = q.id
                    where q.session_id = %s::uuid
                    order by q.order_index, o.order_index
                    """,
                    (quiz_id,),
                )
                option_rows = [dict(row) for row in cursor.fetchall()]
                questions: dict[str, dict[str, Any]] = {}
                for row in option_rows:
                    question_id = str(row["question_id"])
                    questions.setdefault(
                        question_id,
                        {
                            "id": question_id,
                            "question_text": row["question_text"],
                            "explanation": row.get("explanation") or "",
                            "question_payload": row.get("question_payload") or {},
                            "order_index": row["order_index"],
                            "skill": row.get("skill") or "",
                            "options": [],
                        },
                    )["options"].append(row)
                if len(answer_map) != len(questions):
                    raise HTTPException(status_code=400, detail="Please answer all questions before submitting")

                for question in questions:
                    question_row = questions[question]
                    selected_id = answer_map.get(question)
                    options = question_row["options"]
                    selected = next((option for option in options if str(option["option_id"]) == selected_id), None)
                    correct_option = next((option for option in options if option["is_correct"]), None)
                    if not selected or not correct_option:
                        raise HTTPException(status_code=400, detail=f"Invalid answer for question {question}")
                    is_correct = bool(selected["is_correct"])
                    correct_count += 1 if is_correct else 0
                    details.append(
                        {
                            "questionId": question,
                            "questionText": question_row["question_text"],
                            "selectedOptionId": str(selected["option_id"]),
                            "selectedOptionText": selected["option_text"],
                            "selectedAnswer": selected["option_text"],
                            "correctOptionId": str(correct_option["option_id"]),
                            "correctOptionText": correct_option["option_text"],
                            "correctAnswer": correct_option["option_text"],
                            "isCorrect": is_correct,
                            "explanation": question_row.get("explanation") or "",
                            "skill": question_row.get("skill") or "",
                            "cefrLevel": (question_row.get("question_payload") or {}).get("cefrLevel"),
                        }
                    )

                total = len(questions)
                percentage = round((correct_count / total) * 100) if total else 0
                earned_xp = correct_count * 2 + (5 if percentage == 100 else 0)
                earned_coins = correct_count // 2 + (2 if percentage == 100 else 0)
                attempt_id = str(uuid4())
                cursor.execute(
                    """
                    insert into quiz_attempts (id, user_id, quiz_id, score, total_questions, correct_answers, earned_xp, earned_coins, percentage, created_at)
                    values (%s::uuid, %s::uuid, %s, %s, %s, %s, %s, %s, %s, now())
                    """,
                    (attempt_id, user_id, quiz_id, correct_count, total, correct_count, earned_xp, earned_coins, percentage),
                )
                if details:
                    values_sql = ", ".join(["(%s::uuid, %s, %s, %s, now())"] * len(details))
                    params = tuple(
                        value
                        for detail in details
                        for value in (attempt_id, detail["questionId"], detail["selectedOptionId"], detail["isCorrect"])
                    )
                    cursor.execute(
                        f"""
                        insert into quiz_attempt_answers (attempt_id, question_id, selected_option_id, is_correct, created_at)
                        values {values_sql}
                        """,
                        params,
                    )
            connection.commit()
            
            if background_tasks is not None:
                background_tasks.add_task(self.update_quiz_proficiency_safely, user_id, details)
            else:
                self.update_quiz_proficiency_safely(user_id, details)

        attempt_payload = self.build_scored_attempt_payload(
            attempt_id,
            user_id,
            quiz_id,
            details,
            correct_count,
            total,
            earned_xp,
            earned_coins,
            percentage,
        )
        return self.apply_quiz_rewards_safely(user_id, attempt_id, earned_xp, earned_coins, correct_count, attempt_payload, background_tasks)

    def format_attempt(self, attempt_id: str, user_id: str | None = None) -> dict[str, Any]:
        if self.use_postgres:
            if user_id is None:
                attempt = postgres_db.fetch_one("select * from quiz_attempts where id = %s::uuid", (attempt_id,))
            else:
                attempt = postgres_db.fetch_one(
                    "select * from quiz_attempts where id = %s::uuid and user_id = %s::uuid",
                    (attempt_id, user_id),
                )
            if not attempt:
                raise HTTPException(status_code=404, detail="Quiz attempt not found")
            rows = postgres_db.fetch_all(
                """
                select
                  q.id as question_id,
                  q.question_text,
                  q.explanation,
                  q.question_payload,
                  selected.id as selected_option_id,
                  selected.option_text as selected_option_text,
                  correct.id as correct_option_id,
                  correct.option_text as correct_option_text,
                  a.is_correct
                from quiz_attempt_answers a
                join quiz_session_questions q on q.id = a.question_id::uuid
                join quiz_session_options selected on selected.id = a.selected_option_id::uuid
                join quiz_session_options correct on correct.session_question_id = q.id and correct.is_correct = true
                where a.attempt_id = %s::uuid
                order by q.order_index
                """,
                (attempt_id,),
            )
            return {
                "id": str(attempt["id"]),
                "attemptId": str(attempt["id"]),
                "userId": str(attempt["user_id"]),
                "quizId": attempt["quiz_id"],
                "score": attempt["score"],
                "totalQuestions": attempt["total_questions"],
                "correctAnswers": attempt["correct_answers"],
                "earnedXp": attempt["earned_xp"],
                "earnedCoins": attempt["earned_coins"],
                "percentage": attempt["percentage"],
                "answers": [
                    {
                        "questionId": str(row["question_id"]),
                        "questionText": row["question_text"],
                        "selectedOptionId": str(row["selected_option_id"]),
                        "selectedOptionText": row["selected_option_text"],
                        "selectedAnswer": row["selected_option_text"],
                        "correctOptionId": str(row["correct_option_id"]),
                        "correctOptionText": row["correct_option_text"],
                        "correctAnswer": row["correct_option_text"],
                        "isCorrect": row["is_correct"],
                        "explanation": row.get("explanation") or "",
                        "cefrLevel": (row.get("question_payload") or {}).get("cefrLevel"),
                    }
                    for row in rows
                ],
                "createdAt": attempt["created_at"],
            }

        attempt = self._attempts.get(attempt_id)
        if not attempt or (user_id is not None and str(attempt.get("user_id")) != str(user_id)):
            raise HTTPException(status_code=404, detail="Quiz attempt not found")
        return {
            "id": attempt["id"],
            "attemptId": attempt["id"],
            "userId": str(attempt["user_id"]),
            "quizId": attempt["quiz_id"],
            "score": attempt["score"],
            "totalQuestions": attempt["total_questions"],
            "correctAnswers": attempt["correct_answers"],
            "earnedXp": attempt["earned_xp"],
            "earnedCoins": attempt["earned_coins"],
            "percentage": attempt["percentage"],
            "answers": self._attempt_answers.get(attempt_id, []),
            "createdAt": attempt["created_at"],
        }

    def build_level_up_payload(self, previous_stats: dict[str, Any], current_stats: dict[str, Any]) -> dict[str, Any] | None:
        previous_ui_stats = self.format_stats_for_ui(previous_stats)
        current_ui_stats = self.format_stats_for_ui(current_stats)
        previous_level = int(previous_ui_stats.get("level", 0) or 0)
        current_level = int(current_ui_stats.get("level", 0) or 0)
        if current_level <= previous_level:
            return None
        return {
            "level": current_level,
            "nextLevelXp": current_ui_stats.get("nextLevelXp", 0),
            "xp": current_ui_stats.get("xp", 0),
        }

    def build_attempt_response(
        self,
        attempt_id: str,
        previous_stats: dict[str, Any],
        current_stats: dict[str, Any],
        daily_check_in: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        attempt = self.format_attempt(attempt_id)
        attempt["userStats"] = self.format_stats_for_ui(current_stats)
        attempt["levelUp"] = self.build_level_up_payload(previous_stats, current_stats)
        if daily_check_in is not None:
            attempt["dailyCheckIn"] = daily_check_in
        return attempt

    def increment_missions(self, user_id: str, target_type: str, amount: int) -> None:
        self.ensure_mission_rows(user_id)
        rows = self._mission_rows(user_id)
        changed_rows: list[dict[str, Any]] = []
        for row in rows:
            if not self._mission_row_is_visible(row) or row.get("is_completed"):
                continue
            mission = self._mission_definition_from_db(str(row["mission_id"]), user_id=user_id)
            if not mission or mission["target_type"] != target_type:
                continue
            row["progress"] = min(mission["target_value"], row.get("progress", 0) + amount)
            row["is_completed"] = row["progress"] >= mission["target_value"]
            row["completed_at"] = utc_now() if row["is_completed"] else None
            row["updated_at"] = utc_now()
            changed_rows.append(row)

        if self.use_postgres:
            for row in changed_rows:
                postgres_db.execute(
                    """
                    update user_missions
                    set progress = %s,
                        is_completed = %s,
                        completed_at = %s,
                        updated_at = now()
                    where id = %s::uuid
                    """,
                    (row["progress"], row["is_completed"], row.get("completed_at"), row["id"]),
                )
            return

        if self.use_supabase:
            for row in changed_rows:
                self._table("user_missions").update(row).eq("id", row["id"]).execute()

    def _achievement_rows(self, user_id: str) -> list[dict[str, Any]]:
        if self.use_postgres:
            return [dict(row) for row in postgres_db.fetch_all("select * from user_achievements where user_id = %s::uuid", (user_id,))]
        if self.use_supabase:
            return self._table("user_achievements").select("*").eq("user_id", user_id).execute().data
        return self._user_achievements.setdefault(user_id, [])

    def unlock_achievements(self, user_id: str) -> None:
        stats = self.get_stats(user_id)
        unlocked = self._achievement_rows(user_id)
        unlocked_ids = {row["achievement_id"] for row in unlocked}
        newly_unlocked: list[dict[str, Any]] = []
        for achievement in self._achievement_definitions():
            if achievement["id"] in unlocked_ids:
                continue
            value = self._metric_value(stats, achievement["condition_type"])
            if value >= achievement["condition_value"]:
                row = {"id": str(uuid4()), "user_id": user_id, "achievement_id": achievement["id"], "unlocked_at": utc_now(), "is_claimed": False, "claimed_at": None}
                newly_unlocked.append(row)
                unlocked_ids.add(achievement["id"])

        if not newly_unlocked:
            return

        if self.use_postgres:
            has_created_at = self.postgres_column_exists("user_achievements", "created_at")
            has_updated_at = self.postgres_column_exists("user_achievements", "updated_at")
            extra_columns: list[str] = []
            extra_values_sql_parts: list[str] = []

            if has_created_at:
                extra_columns.append("created_at")
                extra_values_sql_parts.append("now()")
            if has_updated_at:
                extra_columns.append("updated_at")
                extra_values_sql_parts.append("now()")

            values_sql = ", ".join(
                [
                    f"(%s::uuid, %s::uuid, %s, %s, false, null{', ' if extra_values_sql_parts else ''}{', '.join(extra_values_sql_parts)})"
                ]
                * len(newly_unlocked)
            )
            params = tuple(
                value
                for row in newly_unlocked
                for value in (row["id"], row["user_id"], row["achievement_id"], row["unlocked_at"])
            )
            postgres_db.execute(
                f"""
                insert into user_achievements (id, user_id, achievement_id, unlocked_at, is_claimed, claimed_at{', ' if extra_columns else ''}{', '.join(extra_columns)})
                values {values_sql}
                on conflict (user_id, achievement_id) do nothing
                """,
                params,
            )
            return

        if self.use_supabase:
            self._table("user_achievements").insert(newly_unlocked).execute()
            return

        self._user_achievements.setdefault(user_id, []).extend(newly_unlocked)

    def list_achievements(self, user_id: str) -> list[dict[str, Any]]:
        self.unlock_achievements(user_id)
        user_rows = self._achievement_rows(user_id)
        stats = self.get_stats(user_id)
        unlocked_by_achievement_id = {row["achievement_id"]: row for row in user_rows}
        return [
            self.format_achievement(
                item,
                unlocked_by_achievement_id.get(item["id"]),
                self.achievement_progress(item, stats),
            )
            for item in self._achievement_definitions()
        ]

    def achievement_progress(self, achievement: dict[str, Any], stats: dict[str, Any]) -> int:
        value = self._metric_value(stats, achievement["condition_type"])
        return min(int(value or 0), int(achievement["condition_value"]))

    def format_achievement(
        self,
        achievement: dict[str, Any],
        row: dict[str, Any] | None,
        progress: int | None = None,
    ) -> dict[str, Any]:
        return {
            "id": achievement["id"],
            "name": achievement["title"],
            "title": achievement["title"],
            "titleKey": f"rewardsAchievements.{achievement['id']}.title",
            "description": achievement["description"],
            "descriptionKey": f"rewardsAchievements.{achievement['id']}.description",
            "icon": achievement["icon"],
            "type": "badge",
            "rewardXp": achievement["reward_xp"],
            "rewardCoins": achievement["reward_coins"],
            "progress": progress,
            "target": achievement["condition_value"],
            "unlocked": bool(row),
            "isClaimed": bool(row and row.get("is_claimed")),
            "unlockedAt": row.get("unlocked_at") if row else None,
        }

    def claim_achievement(self, user_id: str, achievement_id: str) -> dict[str, Any]:
        achievement = next((item for item in self._achievement_definitions() if item["id"] == achievement_id), None)
        if not achievement:
            raise HTTPException(status_code=404, detail="Achievement not found")
        self.unlock_achievements(user_id)
        row = next((item for item in self._achievement_rows(user_id) if item["achievement_id"] == achievement_id), None)
        if not row:
            raise HTTPException(status_code=400, detail="Achievement is locked")
        if row.get("is_claimed"):
            raise HTTPException(status_code=409, detail="Achievement already claimed")
        row["is_claimed"] = True
        row["claimed_at"] = utc_now()
        if self.use_postgres and self.postgres_column_exists("user_achievements", "updated_at"):
            row["updated_at"] = utc_now()
        if self.use_postgres:
            if self.postgres_column_exists("user_achievements", "updated_at"):
                postgres_db.execute(
                    """
                    update user_achievements
                    set is_claimed = true,
                        claimed_at = now(),
                        updated_at = now()
                    where id = %s::uuid
                    """,
                    (row["id"],),
                )
            else:
                postgres_db.execute(
                    """
                    update user_achievements
                    set is_claimed = true,
                        claimed_at = now()
                    where id = %s::uuid
                    """,
                    (row["id"],),
                )
        elif self.use_supabase:
            self._table("user_achievements").update(row).eq("id", row["id"]).execute()
        stats = self.get_stats(user_id)
        self.update_stats(user_id, {"xp": stats["xp"] + achievement["reward_xp"], "coins": stats["coins"] + achievement["reward_coins"]})
        return self.format_achievement(achievement, row, achievement["condition_value"])

    def get_unlocked_model_ids(self, user_id: str) -> set[str]:
        self.ensure_user_defaults(user_id)
        if self.use_postgres:
            if not self.postgres_table_exists("user_unlocked_companion_models"):
                return set()
            try:
                rows = postgres_db.fetch_all(
                    "select model_id from user_unlocked_companion_models where user_id = %s::uuid",
                    (user_id,),
                )
                return {row["model_id"] for row in rows}
            except Exception as error:
                if table_missing_error(error, "user_unlocked_companion_models"):
                    self._postgres_table_exists_cache["user_unlocked_companion_models"] = False
                    return set()
                raise
        if self.use_supabase:
            rows = self._table("user_unlocked_companion_models").select("model_id").eq("user_id", user_id).execute().data
            return {row["model_id"] for row in rows}
        return set(self._unlocked_models.get(user_id, set()))

    def get_unlocked_background_ids(self, user_id: str) -> set[str]:
        self.ensure_user_defaults(user_id)
        if self.use_postgres:
            if not self.postgres_table_exists("user_unlocked_room_backgrounds"):
                return {"cozy-night"}
            try:
                rows = postgres_db.fetch_all(
                    "select background_id from user_unlocked_room_backgrounds where user_id = %s::uuid",
                    (user_id,),
                )
                unlocked_ids = {row["background_id"] for row in rows}
                unlocked_ids.add("cozy-night")
                return unlocked_ids
            except Exception as error:
                if table_missing_error(error, "user_unlocked_room_backgrounds"):
                    self._postgres_table_exists_cache["user_unlocked_room_backgrounds"] = False
                    return {"cozy-night"}
                raise
        if self.use_supabase:
            rows = self._table("user_unlocked_room_backgrounds").select("background_id").eq("user_id", user_id).execute().data
            return {row["background_id"] for row in rows}
        return set(self._unlocked_backgrounds.get(user_id, set()))

    def list_models(self, user_id: str) -> list[dict[str, Any]]:
        unlocked_ids = self.get_unlocked_model_ids(user_id)
        return [self.format_model(row, unlocked=row["id"] in unlocked_ids) for row in COMPANION_MODELS if row.get("source") == "shop"]

    def list_backgrounds(self, user_id: str) -> list[dict[str, Any]]:
        unlocked_ids = self.get_unlocked_background_ids(user_id)
        return [self.format_background(row, unlocked=row["id"] in unlocked_ids) for row in ROOM_BACKGROUNDS]

    def format_model(self, row: dict[str, Any], *, unlocked: bool = True) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "shopName": row["name"],
            "achievementName": row["name"],
            "description": row["description"],
            "rewardLabel": "Mở khóa từ cửa hàng",
            "rarity": row.get("rarity", "common"),
            "type": "vrm",
            "price": row["price"],
            "source": row.get("source", "shop"),
            "unlocked": unlocked,
            "vrmUrl": row["model_url"],
            "modelUrl": row["model_url"],
            "thumbnailUrl": row.get("thumbnail_url", ""),
            "actions": row.get("actions", []),
            "accent": row.get("accent", "cyan"),
        }

    def format_background(self, row: dict[str, Any], *, unlocked: bool = True) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "description": row.get("description", ""),
            "imageUrl": row["image_url"],
            "thumbnailUrl": row["thumbnail_url"],
            "price": row["price"],
            "accent": row.get("accent", "cyan"),
            "unlocked": unlocked,
        }

    def equip_model(self, user_id: str, model_id: str) -> dict[str, Any]:
        model = next((item for item in COMPANION_MODELS if item["id"] == model_id), None)
        if not model:
            raise HTTPException(status_code=404, detail="3D model not found")
        if model_id not in self.get_unlocked_model_ids(user_id):
            raise HTTPException(status_code=403, detail="3D model is locked")
        return self.update_settings(user_id, {"equipped_model_id": model_id, "buddy_3d_enabled": True})

    def select_background(self, user_id: str, background_id: str) -> dict[str, Any]:
        background = next((item for item in ROOM_BACKGROUNDS if item["id"] == background_id), None)
        if not background:
            raise HTTPException(status_code=404, detail="Room background not found")
        if background_id not in self.get_unlocked_background_ids(user_id):
            raise HTTPException(status_code=403, detail="Room background is locked")
        return self.update_settings(user_id, {"room_background_id": background_id})

    def _emit_shop_unlock_notification(
        self,
        *,
        user_id: str,
        item_name: str,
        item_kind: str,
        cost: int,
        target_url: str,
        image_url: str | None = None,
    ) -> None:
        try:
            from backend.notifications.service import create_unlock_notification

            create_unlock_notification(
                user_id,
                item_name=item_name,
                item_kind=item_kind,
                cost=cost,
                target_url=target_url,
                image_url=image_url,
            )
        except Exception:
            logger.exception(
                "shop_unlock_notification_failed",
                extra={"user_id": user_id, "item_kind": item_kind, "item_name": item_name, "target_url": target_url},
            )

    def _emit_shop_unlock_notification_async(
        self,
        *,
        user_id: str,
        item_name: str,
        item_kind: str,
        cost: int,
        target_url: str,
        image_url: str | None = None,
    ) -> None:
        Thread(
            target=self._emit_shop_unlock_notification,
            kwargs={
                "user_id": user_id,
                "item_name": item_name,
                "item_kind": item_kind,
                "cost": cost,
                "target_url": target_url,
                "image_url": image_url,
            },
            daemon=True,
        ).start()

    def _purchase_unique_shop_item(
        self,
        *,
        user_id: str,
        item_id: str,
        item_kind: str,
        cost: int,
        exists_label: str,
        already_owned_detail: str,
        insufficient_detail: str,
        unavailable_detail: str,
        postgres_table_name: str,
        postgres_item_column: str,
        target_url: str,
        image_url: str | None = None,
    ) -> None:
        purchase_started_at = monotonic()
        logger.info(
            "shop_purchase_started",
            extra={"user_id": user_id, "item_id": item_id, "item_kind": item_kind, "cost": cost},
        )

        if self.use_postgres:
            if not self.postgres_table_exists(postgres_table_name):
                raise HTTPException(status_code=503, detail=unavailable_detail)

            with postgres_db.connect() as connection:
                try:
                    with connection.cursor() as cursor:
                        cursor.execute("select coins from user_stats where user_id = %s::uuid for update", (user_id,))
                        stats_row = cursor.fetchone()
                        if not stats_row:
                            raise HTTPException(status_code=404, detail="User stats not found")

                        current_coins = max(0, int(stats_row["coins"] or 0))
                        if current_coins < cost:
                            raise HTTPException(status_code=400, detail=insufficient_detail)

                        cursor.execute(
                            f"select 1 from {postgres_table_name} where user_id = %s::uuid and {postgres_item_column} = %s",
                            (user_id, item_id),
                        )
                        if cursor.fetchone():
                            raise HTTPException(status_code=409, detail=already_owned_detail)

                        cursor.execute(
                            f"""
                            insert into {postgres_table_name} (user_id, {postgres_item_column}, unlocked_at)
                            values (%s::uuid, %s, now())
                            on conflict (user_id, {postgres_item_column}) do nothing
                            returning {postgres_item_column}
                            """,
                            (user_id, item_id),
                        )
                        inserted_row = cursor.fetchone()
                        if not inserted_row:
                            raise HTTPException(status_code=409, detail=already_owned_detail)

                        cursor.execute(
                            """
                            update user_stats
                            set coins = coins - %s,
                                updated_at = now()
                            where user_id = %s::uuid
                              and coins >= %s
                            returning coins
                            """,
                            (cost, user_id, cost),
                        )
                        updated_stats_row = cursor.fetchone()
                        if not updated_stats_row:
                            raise HTTPException(status_code=400, detail=insufficient_detail)

                    connection.commit()
                except Exception:
                    connection.rollback()
                    raise

            logger.info(
                "shop_purchase_succeeded",
                extra={
                    "user_id": user_id,
                    "item_id": item_id,
                    "item_kind": item_kind,
                    "cost": cost,
                    "duration_ms": round((monotonic() - purchase_started_at) * 1000, 2),
                    "notification_mode": "async",
                },
            )
            self._emit_shop_unlock_notification_async(
                user_id=user_id,
                item_name=exists_label,
                item_kind=item_kind,
                cost=cost,
                target_url=target_url,
                image_url=image_url,
            )
            return

        if self.use_supabase:
            current_stats = dict(self.get_stats(user_id))
            current_coins = max(0, int(current_stats.get("coins", 0) or 0))
            if current_coins < cost:
                raise HTTPException(status_code=400, detail=insufficient_detail)

            table = self._table(postgres_table_name)
            existing = table.select(postgres_item_column).eq("user_id", user_id).eq(postgres_item_column, item_id).execute().data
            if existing:
                raise HTTPException(status_code=409, detail=already_owned_detail)

            try:
                self.update_stats(user_id, {"coins": current_coins - cost})
                table.insert({"user_id": user_id, postgres_item_column: item_id, "unlocked_at": utc_now()}).execute()
            except Exception:
                self.update_stats(user_id, {"coins": current_stats.get("coins", 0)})
                try:
                    table.delete().eq("user_id", user_id).eq(postgres_item_column, item_id).execute()
                except Exception:
                    logger.exception(
                        "shop_purchase_supabase_rollback_failed",
                        extra={"user_id": user_id, "item_id": item_id, "item_kind": item_kind},
                    )
                raise

            logger.info(
                "shop_purchase_succeeded",
                extra={
                    "user_id": user_id,
                    "item_id": item_id,
                    "item_kind": item_kind,
                    "cost": cost,
                    "duration_ms": round((monotonic() - purchase_started_at) * 1000, 2),
                    "notification_mode": "async",
                },
            )
            self._emit_shop_unlock_notification_async(
                user_id=user_id,
                item_name=exists_label,
                item_kind=item_kind,
                cost=cost,
                target_url=target_url,
                image_url=image_url,
            )
            return

        current_stats = deepcopy(self.get_stats(user_id))
        current_coins = max(0, int(current_stats.get("coins", 0) or 0))
        if current_coins < cost:
            raise HTTPException(status_code=400, detail=insufficient_detail)

        unlocked_map = self._unlocked_models if item_kind == "model" else self._unlocked_backgrounds
        unlocked_before = set(unlocked_map.get(user_id, set()))
        if item_id in unlocked_before:
            raise HTTPException(status_code=409, detail=already_owned_detail)

        try:
            self.update_stats(user_id, {"coins": current_coins - cost})
            unlocked_map.setdefault(user_id, set()).add(item_id)
        except Exception:
            self._stats[user_id] = current_stats
            unlocked_map[user_id] = unlocked_before
            logger.exception(
                "shop_purchase_memory_rollback",
                extra={"user_id": user_id, "item_id": item_id, "item_kind": item_kind},
            )
            raise

        logger.info(
            "shop_purchase_succeeded",
            extra={
                "user_id": user_id,
                "item_id": item_id,
                "item_kind": item_kind,
                "cost": cost,
                "duration_ms": round((monotonic() - purchase_started_at) * 1000, 2),
                "notification_mode": "async",
            },
        )
        self._emit_shop_unlock_notification_async(
            user_id=user_id,
            item_name=exists_label,
            item_kind=item_kind,
            cost=cost,
            target_url=target_url,
            image_url=image_url,
        )

    def purchase_model(self, user_id: str, model_id: str) -> dict[str, Any]:
        model = next((item for item in COMPANION_MODELS if item["id"] == model_id and item.get("source") == "shop"), None)
        if not model:
            raise HTTPException(status_code=404, detail="3D model not found")
        cost = int(model.get("price", 0) or 0)
        self._purchase_unique_shop_item(
            user_id=user_id,
            item_id=model_id,
            item_kind="model",
            cost=cost,
            exists_label=str(model.get("name") or model_id),
            already_owned_detail="3D model already owned",
            insufficient_detail="Not enough coins",
            unavailable_detail="3D model unlocks are unavailable until the shop schema is installed",
            postgres_table_name="user_unlocked_companion_models",
            postgres_item_column="model_id",
            target_url="/buddy-3d",
            image_url=model.get("thumbnail_url"),
        )
        return self.get_settings(user_id)

    def purchase_background(self, user_id: str, background_id: str) -> dict[str, Any]:
        background = next((item for item in ROOM_BACKGROUNDS if item["id"] == background_id), None)
        if not background:
            raise HTTPException(status_code=404, detail="Room background not found")
        cost = int(background.get("price", 0) or 0)
        self._purchase_unique_shop_item(
            user_id=user_id,
            item_id=background_id,
            item_kind="background",
            cost=cost,
            exists_label=str(background.get("name") or background_id),
            already_owned_detail="Room background already owned",
            insufficient_detail="Not enough coins",
            unavailable_detail="Room background unlocks are unavailable until the shop schema is installed",
            postgres_table_name="user_unlocked_room_backgrounds",
            postgres_item_column="background_id",
            target_url="/buddy-room",
            image_url=background.get("thumbnail_url") or background.get("image_url"),
        )
        return self.get_settings(user_id)

    def progress_summary(self, user_id: str) -> dict[str, Any]:
        stats = self.get_stats(user_id)
        return self.progress_summary_from_stats(stats, user_id)

    def build_weekly_xp_activity(self, user_id: str) -> tuple[list[int], list[str]]:
        today = date.today()
        days = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
        day_index = {day.isoformat(): index for index, day in enumerate(days)}
        xp7days = [0] * len(days)

        if self.use_postgres:
            rows = postgres_db.fetch_all(
                """
                select earned_xp, created_at
                from quiz_attempts
                where user_id = %s::uuid
                  and created_at >= %s
                order by created_at asc
                """,
                (user_id, datetime.combine(days[0], datetime.min.time(), tzinfo=timezone.utc)),
            )
            attempts = [dict(row) for row in rows]
        else:
            attempts = [
                attempt
                for attempt in self._attempts.values()
                if str(attempt.get("user_id")) == str(user_id)
            ]

        for attempt in attempts:
            created_at = parse_iso_datetime(attempt.get("created_at"))
            if not created_at:
                continue
            day_key = created_at.date().isoformat()
            if day_key not in day_index:
                continue
            xp7days[day_index[day_key]] += max(0, int(attempt.get("earned_xp", 0) or 0))

        return xp7days, [weekday_label(day) for day in days]

    def build_topic_progress(self, user_id: str) -> list[dict[str, Any]]:
        if self.use_postgres:
            rows = postgres_db.fetch_all(
                """
                select
                  coalesce(nullif(dw.type, ''), nullif(q.question_type, ''), 'general') as raw_topic,
                  count(*) as total_answers,
                  sum(case when a.is_correct then 1 else 0 end) as correct_answers
                from quiz_attempt_answers a
                join quiz_attempts attempt on attempt.id = a.attempt_id::uuid
                join quiz_session_questions q on q.id = a.question_id::uuid
                left join dictionary_words dw on dw.id = q.dictionary_word_id
                where attempt.user_id = %s::uuid
                group by raw_topic
                order by total_answers desc, raw_topic asc
                """,
                (user_id,),
            )
            topic_rows = [dict(row) for row in rows]
        else:
            question_topic_map: dict[str, str] = {}
            for quiz in QUIZZES:
                for question in quiz.get("questions", []):
                    question_topic_map[str(question.get("id"))] = str(quiz.get("topic") or "general")

            totals: dict[str, dict[str, int]] = {}
            for attempt_id, answers in self._attempt_answers.items():
                attempt = self._attempts.get(attempt_id)
                if not attempt or str(attempt.get("user_id")) != str(user_id):
                    continue
                for answer in answers:
                    raw_topic = question_topic_map.get(str(answer.get("questionId")), "general")
                    bucket = totals.setdefault(raw_topic, {"correct_answers": 0, "total_answers": 0})
                    bucket["total_answers"] += 1
                    bucket["correct_answers"] += 1 if answer.get("isCorrect") else 0

            topic_rows = [
                {"raw_topic": topic, **values}
                for topic, values in sorted(totals.items(), key=lambda item: (-item[1]["total_answers"], item[0]))
            ]

        topic_progress: list[dict[str, Any]] = []
        for row in topic_rows:
            total_answers = int(row.get("total_answers", 0) or 0)
            if total_answers <= 0:
                continue
            correct_answers = int(row.get("correct_answers", 0) or 0)
            topic_progress.append(
                {
                    "topic": format_topic_label(str(row.get("raw_topic") or "general")),
                    "score": round((correct_answers / total_answers) * 100),
                    "correctAnswers": correct_answers,
                    "totalAnswers": total_answers,
                }
            )

        return topic_progress

    def resolve_quiz_accuracy_metrics(self, stats: dict[str, Any], user_id: str | None = None) -> dict[str, int]:
        correct_answers = int(stats.get("total_correct_answers", 0) or 0)

        if self.use_postgres and user_id:
            row = postgres_db.fetch_one(
                """
                select
                  coalesce(sum(total_questions), 0) as total_questions,
                  coalesce(sum(correct_answers), 0) as correct_answers
                from quiz_attempts
                where user_id = %s::uuid
                """,
                (user_id,),
            )
            total_questions = int((row or {}).get("total_questions", 0) or 0)
            resolved_correct_answers = int((row or {}).get("correct_answers", correct_answers) or 0)
            accuracy = round((resolved_correct_answers / total_questions) * 100) if total_questions > 0 else 0
            return {
                "accuracy": accuracy,
                "correct_answers": resolved_correct_answers,
                "total_questions": total_questions,
            }

        if user_id:
            attempts = [
                attempt
                for attempt in self._attempts.values()
                if str(attempt.get("user_id")) == str(user_id)
            ]
            if attempts:
                total_questions = sum(int(attempt.get("total_questions", 0) or 0) for attempt in attempts)
                resolved_correct_answers = sum(int(attempt.get("correct_answers", 0) or 0) for attempt in attempts)
                accuracy = round((resolved_correct_answers / total_questions) * 100) if total_questions > 0 else 0
                return {
                    "accuracy": accuracy,
                    "correct_answers": resolved_correct_answers,
                    "total_questions": total_questions,
                }

        fallback_total_questions = max(1, int(stats.get("total_quizzes", 0) or 0) * 3)
        return {
            "accuracy": round((correct_answers / fallback_total_questions) * 100) if fallback_total_questions > 0 else 0,
            "correct_answers": correct_answers,
            "total_questions": fallback_total_questions,
        }

    def build_ai_roadmap(
        self,
        stats: dict[str, Any],
        xp7days: list[int],
        topic_progress: list[dict[str, Any]],
        weak_topics: list[str],
        accuracy: int,
    ) -> list[str]:
        total_study_minutes = int(stats.get("total_study_minutes", 0) or 0)
        current_streak = int(stats.get("streak", 0) or 0)
        roadmap: list[str] = []

        if stats.get("total_quizzes", 0) <= 0:
            roadmap.append("Làm 1 quiz đầu tiên để hệ thống bắt đầu phân tích tiến độ học của bạn.")
        if weak_topics:
            roadmap.append(f"Ôn lại chủ đề {weak_topics[0]} trước khi làm thêm quiz mới để tăng độ chính xác.")
        if accuracy < 70:
            roadmap.append("Chọn một quiz ngắn và tập trung làm chậm, chắc để cải thiện độ chính xác tổng thể.")
        if sum(xp7days) <= 0:
            roadmap.append("Hôm nay nên hoàn thành ít nhất 1 quiz để biểu đồ XP 7 ngày bắt đầu ghi nhận tiến độ thật.")
        if total_study_minutes < 90:
            roadmap.append("Tăng thêm 15-20 phút học trong ngày để xây nền đều hơn cho tuần này.")
        if current_streak > 0:
            roadmap.append(f"Giữ streak thêm 1 ngày nữa để không làm gián đoạn nhịp học hiện tại của bạn.")
        else:
            roadmap.append("Bắt đầu streak mới bằng một phiên học ngắn hôm nay, chỉ cần 10-15 phút cũng đủ.")
        if topic_progress:
            strongest_topic = max(topic_progress, key=lambda item: item["score"])
            roadmap.append(f"Tiếp tục phát huy ở {strongest_topic['topic']} vì đây đang là mảng bạn làm tốt nhất.")

        deduped: list[str] = []
        seen: set[str] = set()
        for item in roadmap:
            if item in seen:
                continue
            seen.add(item)
            deduped.append(item)
            if len(deduped) >= 3:
                break

        return deduped

    def progress_summary_from_stats(self, stats: dict[str, Any], user_id: str | None = None) -> dict[str, Any]:
        stats = self.normalize_stats_row(stats)
        if user_id:
            cache_key = str(user_id)
            fingerprint = self._progress_summary_fingerprint(stats)
            cached = self._progress_summary_cache.get(cache_key)
            if cached and cached.get("fingerprint") == fingerprint and monotonic() - float(cached.get("created_at", 0.0)) < PROGRESS_SUMMARY_CACHE_TTL_SECONDS:
                return deepcopy(cached["value"])
        total_quizzes = stats.get("total_quizzes", 0)
        accuracy_metrics = self.resolve_quiz_accuracy_metrics(stats, user_id)
        xp7days, xp7day_labels = self.build_weekly_xp_activity(user_id) if user_id else ([0] * 7, ["T2", "T3", "T4", "T5", "T6", "T7", "CN"])
        topic_progress = self.build_topic_progress(user_id) if user_id else []
        strong_topics = [item["topic"] for item in sorted(topic_progress, key=lambda topic: (-topic["score"], -topic["totalAnswers"], topic["topic"]))[:3]]
        weak_topics = [item["topic"] for item in sorted(topic_progress, key=lambda topic: (topic["score"], -topic["totalAnswers"], topic["topic"]))[:3]]
        ai_roadmap = self.build_ai_roadmap(stats, xp7days, topic_progress, weak_topics, accuracy_metrics["accuracy"])
        summary = {
            "level": stats["level"],
            "xp": resolve_level_progress(stats["xp"])["xp_into_level"],
            "coins": stats["coins"],
            "streak": stats["streak"],
            "totalQuizzes": total_quizzes,
            "quizCompleted": total_quizzes,
            "accuracy": accuracy_metrics["accuracy"],
            "studyTime": f"{stats.get('total_study_minutes', 0) // 60}h {stats.get('total_study_minutes', 0) % 60}m",
            "weeklyActivity": xp7days,
            "xp7Days": xp7days,
            "xp7DayLabels": xp7day_labels,
            "topicProgress": topic_progress,
            "strongTopics": strong_topics,
            "weakTopics": weak_topics,
            "aiRoadmap": ai_roadmap,
        }
        if user_id:
            self._progress_summary_cache[str(user_id)] = {
                "created_at": monotonic(),
                "fingerprint": self._progress_summary_fingerprint(stats),
                "value": deepcopy(summary),
            }
        return summary

    def dashboard(self, user_id: str) -> dict[str, Any]:
        cache_key = str(user_id)
        cached = self._dashboard_cache.get(cache_key)
        if cached and monotonic() - float(cached.get("created_at", 0.0)) < DASHBOARD_CACHE_TTL_SECONDS:
            return deepcopy(cached["value"])
        if self.use_postgres:
            row = postgres_db.fetch_one(
                """
                select
                  p.id as profile_id,
                  p.email,
                  p.role,
                  p.display_name,
                  p.avatar_url,
                  s.user_id as stats_user_id,
                  s.level,
                  s.xp,
                  s.coins,
                  s.streak,
                  s.total_quizzes,
                  s.total_correct_answers,
                  s.total_study_minutes,
                  s.last_active_at,
                  s.updated_at as stats_updated_at,
                  settings.active_buddy_id,
                  settings.equipped_model_id,
                  settings.room_background_id,
                  settings.buddy_3d_enabled,
                  ub.id as user_buddy_id,
                  ub.buddy_id as user_buddy_buddy_id,
                  ub.is_selected as user_buddy_is_selected,
                  ub.level as user_buddy_level,
                  ub.xp as user_buddy_xp,
                  state.joy as buddy_state_joy,
                  state.energy as buddy_state_energy,
                  state.focus as buddy_state_focus,
                  state.mood as buddy_state_mood
                from profiles p
                left join user_stats s on s.user_id = p.id
                left join user_companion_settings settings on settings.user_id = p.id
                left join user_buddies ub on ub.user_id = p.id and ub.buddy_id = settings.active_buddy_id
                left join user_buddy_states state on state.user_id = p.id and state.buddy_id = settings.active_buddy_id
                where p.id = %s::uuid
                """,
                (user_id,),
            )
            if not row:
                raise HTTPException(status_code=404, detail="User not found")
            if row.get("stats_user_id") is None or row.get("active_buddy_id") is None:
                self.ensure_user_defaults(user_id)
                return self.dashboard(user_id)

            user = public_user(
                {
                    "id": row["profile_id"],
                    "email": row["email"],
                    "role": row.get("role", "student"),
                    "display_name": row.get("display_name"),
                    "avatar_url": row.get("avatar_url") or "",
                }
            )
            stats = {
                "user_id": row["stats_user_id"],
                "level": row["level"],
                "xp": row["xp"],
                "coins": row["coins"],
                "streak": row["streak"],
                "total_quizzes": row["total_quizzes"],
                "total_correct_answers": row["total_correct_answers"],
                "total_study_minutes": row["total_study_minutes"],
                "last_active_at": row.get("last_active_at"),
                "updated_at": row.get("stats_updated_at"),
            }
            progress_summary = self.progress_summary_from_stats(stats, user_id)
            try:
                daily_quests = self.list_missions(user_id, "daily")
            except Exception:
                logger.exception("dashboard_daily_quests_failed", extra={"user_id": user_id})
                daily_quests = []
            settings = {
                "active_buddy_id": row["active_buddy_id"],
                "equipped_model_id": row.get("equipped_model_id"),
                "room_background_id": row.get("room_background_id"),
                "buddy_3d_enabled": row.get("buddy_3d_enabled"),
            }
            buddy = next((item for item in BUDDIES if item["id"] == settings.get("active_buddy_id")), BUDDIES[0])
            user_buddy = None
            if row.get("user_buddy_buddy_id"):
                user_buddy = {
                    "id": row.get("user_buddy_id"),
                    "buddy_id": row.get("user_buddy_buddy_id"),
                    "is_selected": row.get("user_buddy_is_selected"),
                    "level": row.get("user_buddy_level"),
                    "xp": row.get("user_buddy_xp"),
                }
            buddy_progress = resolve_level_progress((user_buddy or {}).get("xp", 0))
            current_buddy = {
                **buddy,
                "fallbackImage": buddy.get("fallbackImage") or buddy.get("avatar_url"),
                "mood": row.get("buddy_state_mood") or buddy.get("mood") or buddy.get("default_mood", "idle"),
                "level": buddy_progress["level"],
                "xp": buddy_progress["xp_into_level"],
                "totalXp": buddy_progress["total_xp"],
                "nextLevelXp": buddy_progress["next_level_xp"],
                "energy": row.get("buddy_state_energy") or 76,
                "focus": row.get("buddy_state_focus") or 68,
                "motivation": row.get("buddy_state_joy") or 84,
                "quote": "Bạn đang tiến bộ tốt, làm thêm một quiz nữa nhé!",
            }
            value = {
                "user": {**user, **self.format_stats_for_ui(stats, progress_summary)},
                "statsCards": [
                    {"label": "Level hiện tại", "value": f"Lv. {stats['level']}", "tone": "violet", "icon": "Zap"},
                    {"label": "Tổng XP", "value": f"{stats['xp']:,}", "tone": "blue", "icon": "Sparkles"},
                    {"label": "Streak", "value": f"{stats['streak']} ngày", "tone": "orange", "icon": "Flame"},
                ],
                "dailyQuests": daily_quests,
                "progressSummary": progress_summary,
                "currentBuddy": current_buddy,
                "aiSuggestion": {
                    "title": "Gợi ý từ AI",
                    "text": "Bạn đang làm tốt Vocabulary. Hôm nay nên dành 20 phút cho Present Perfect và làm 1 quiz Grammar mức trung bình.",
                },
            }
            self._dashboard_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(value)}
            return value

        user = public_user(self.get_user(user_id))
        stats = self.get_stats(user_id)
        progress_summary = self.progress_summary_from_stats(stats, user_id)
        try:
            daily_quests = self.list_missions(user_id, "daily")
        except Exception:
            logger.exception("dashboard_daily_quests_failed", extra={"user_id": user_id})
            daily_quests = []
        value = {
            "user": {**user, **self.format_stats_for_ui(stats, progress_summary)},
            "statsCards": [
                {"label": "Level hiện tại", "value": f"Lv. {stats['level']}", "tone": "violet", "icon": "Zap"},
                {"label": "Tổng XP", "value": f"{stats['xp']:,}", "tone": "blue", "icon": "Sparkles"},
                {"label": "Streak", "value": f"{stats['streak']} ngày", "tone": "orange", "icon": "Flame"},
            ],
            "dailyQuests": daily_quests,
            "progressSummary": progress_summary,
            "currentBuddy": self.active_buddy(user_id),
            "aiSuggestion": {
                "title": "Gợi ý từ AI",
                "text": "Bạn đang làm tốt Vocabulary. Hôm nay nên dành 20 phút cho Present Perfect và làm 1 quiz Grammar mức trung bình.",
            },
        }
        self._dashboard_cache[cache_key] = {"created_at": monotonic(), "value": deepcopy(value)}
        return value

    def format_stats_for_ui(self, stats: dict[str, Any], progress_summary: dict[str, Any] | None = None, user_id: str | None = None) -> dict[str, Any]:
        stats = self.normalize_stats_row(stats)
        level_progress = resolve_level_progress(stats["xp"])
        progress_summary = progress_summary or self.progress_summary_from_stats(stats, user_id)
        return {
            "level": stats["level"],
            "xp": level_progress["xp_into_level"],
            "nextLevelXp": level_progress["next_level_xp"],
            "totalXp": stats["xp"],
            "streak": stats["streak"],
            "streakGoal": stats.get("streak_goal", 7),
            "streakFreezes": stats.get("streak_freezes", 0),
            "streakFreezePurchaseCount": stats.get("streak_freeze_purchase_count", 0),
            "streakFreezeNextCost": streak_freeze_cost(int(stats.get("streak_freeze_purchase_count", 0) or 0)),
            "streakFreezeAutoApply": bool(stats.get("streak_freeze_auto_apply", True)),
            "streakGoalReached": int(stats["streak"]) >= int(stats.get("streak_goal", 7) or 7),
            "coins": stats["coins"],
            "quizCompleted": stats.get("total_quizzes", 0),
            "accuracy": progress_summary["accuracy"],
            "studyTime": progress_summary["studyTime"],
        }

    def ensure_catalog_seeded(self, skip_missions: bool = False) -> None:
        if not self.use_postgres:
            return
        for buddy in BUDDIES:
            postgres_db.execute(
                """
                insert into buddies (id, name, role, type, emoji, gradient, description, personality, avatar_url, tags, skills, accent, rarity, default_mood, is_active)
                values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s, %s, %s, true)
                on conflict (id) do nothing
                """,
                (
                    buddy["id"],
                    buddy["name"],
                    buddy["role"],
                    buddy["type"],
                    buddy["emoji"],
                    buddy["gradient"],
                    buddy["description"],
                    buddy["personality"],
                    buddy["avatar_url"],
                    json.dumps(buddy["tags"], ensure_ascii=False),
                    json.dumps(buddy["skills"], ensure_ascii=False),
                    buddy["accent"],
                    buddy["rarity"],
                    buddy["default_mood"],
                ),
            )
        for model in COMPANION_MODELS:
            postgres_db.execute(
                """
                insert into companion_models (id, name, description, model_url, thumbnail_url, rarity, price, tags, actions, accent, source, is_active)
                values (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s, %s, true)
                on conflict (id) do nothing
                """,
                (
                    model["id"],
                    model["name"],
                    model["description"],
                    model["model_url"],
                    model["thumbnail_url"],
                    model["rarity"],
                    model["price"],
                    json.dumps(model["tags"], ensure_ascii=False),
                    json.dumps(model["actions"], ensure_ascii=False),
                    model["accent"],
                    model["source"],
                ),
            )
        for background in ROOM_BACKGROUNDS:
            postgres_db.execute(
                """
                insert into room_backgrounds (id, name, description, image_url, thumbnail_url, price, accent, is_active)
                values (%s, %s, %s, %s, %s, %s, %s, true)
                on conflict (id) do nothing
                """,
                (
                    background["id"],
                    background["name"],
                    background["description"],
                    background["image_url"],
                    background["thumbnail_url"],
                    background["price"],
                    background["accent"],
                ),
            )
        if skip_missions:
            return
        self._seed_progress_catalog_postgres()


store = AppStore()
