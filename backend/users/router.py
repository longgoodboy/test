from fastapi import APIRouter, Depends, File, UploadFile

from backend.core.errors import ok
from backend.core.security import get_current_user_id
from backend.users import service
from backend.users.schemas import ProfilePatch, StreakSettingsPatch

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me/stats")
def stats(user_id: str = Depends(get_current_user_id)):
    return ok(service.stats(user_id))


@router.patch("/me/streak-settings")
def update_streak_settings(payload: StreakSettingsPatch, user_id: str = Depends(get_current_user_id)):
    return ok(
        service.update_streak_settings(
            user_id,
            goal_days=payload.goalDays if payload.goalDays is not None else payload.streakGoal,
            auto_apply=payload.autoApplyFreeze if payload.autoApplyFreeze is not None else payload.streakFreezeAutoApply,
        ),
    )


@router.post("/me/streak-freezes/purchase")
def purchase_streak_freeze(user_id: str = Depends(get_current_user_id)):
    return ok(service.purchase_streak_freeze(user_id))


@router.patch("/me/profile")
def update_profile(payload: ProfilePatch, user_id: str = Depends(get_current_user_id)):
    return ok(service.update_profile(user_id, payload.model_dump(exclude_none=True)))


@router.post("/me/avatar")
async def upload_avatar(file: UploadFile = File(...), user_id: str = Depends(get_current_user_id)):
    content = await file.read()
    return ok(service.upload_avatar(user_id, content, file.content_type))

