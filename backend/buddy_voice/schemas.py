from typing import Literal

from pydantic import BaseModel, Field


BuddyVoiceProfile = Literal["buddy_female", "buddy_male"]


class BuddyVoiceSynthesizePayload(BaseModel):
    profile: BuddyVoiceProfile
    text: str = Field(min_length=1, max_length=1200)
    speedFactor: float | None = Field(default=None, ge=0.5, le=1.5)


class BuddyVoiceStatusResponse(BaseModel):
    enabled: bool
    ready: bool
    provider: str
    message: str
    cacheDir: str
    baseUrl: str
    profiles: dict[str, dict[str, object]]

