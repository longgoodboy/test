from pydantic import BaseModel
from fastapi import APIRouter, Depends, Query

from backend.core.errors import ok
from backend.core.security import get_current_user_id
from backend.quests import service

router = APIRouter(prefix="/quests", tags=["quests"])


class QuestRefreshRequest(BaseModel):
    quest_scope: str


class QuestProgressEventRequest(BaseModel):
    event_type: str
    amount: int = 1


@router.get("/refresh-ai/status")
def get_refresh_status(quest_scope: str = Query(...), user_id: str = Depends(get_current_user_id)):
    return ok(service.refresh_status(user_id, quest_scope))


@router.post("/refresh-ai")
def refresh_ai_quests(payload: QuestRefreshRequest, user_id: str = Depends(get_current_user_id)):
    return ok(service.refresh_ai_quests(user_id, payload.quest_scope))


@router.post("/progress-event")
def record_progress_event(payload: QuestProgressEventRequest, user_id: str = Depends(get_current_user_id)):
    return ok(service.record_progress_event(user_id, payload.event_type, payload.amount))
