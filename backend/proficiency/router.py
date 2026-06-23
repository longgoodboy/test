from fastapi import APIRouter, Depends

from backend.core.errors import ok
from backend.core.security import get_current_user_id
from backend.proficiency import service
from backend.proficiency.schemas import PlacementAnswerRequest

router = APIRouter(prefix="/proficiency", tags=["proficiency"])


@router.get("/me")
def get_user_proficiency(user_id: str = Depends(get_current_user_id)):
    return ok(service.get_user_proficiency(user_id))


@router.get("/placement/status")
def get_placement_status(user_id: str = Depends(get_current_user_id)):
    return ok(service.get_placement_status(user_id))


@router.post("/placement/start")
def start_placement_test(user_id: str = Depends(get_current_user_id)):
    return ok(service.start_placement_test(user_id))


@router.post("/placement/answer")
def submit_placement_answer(payload: PlacementAnswerRequest, user_id: str = Depends(get_current_user_id)):
    return ok(service.submit_placement_answer(user_id, payload.test_id, payload.question_id, payload.selected_option_id))
