from pydantic import BaseModel


class ProfilePatch(BaseModel):
    displayName: str | None = None
    display_name: str | None = None
    avatarUrl: str | None = None
    avatar_url: str | None = None


class StreakSettingsPatch(BaseModel):
    goalDays: int | None = None
    streakGoal: int | None = None
    autoApplyFreeze: bool | None = None
    streakFreezeAutoApply: bool | None = None

