from fastapi import APIRouter, BackgroundTasks, Depends, Query

from backend.core.errors import ok
from backend.core.security import get_current_user_id
from backend.quizzes import service
from backend.quizzes.schemas import GeneratedQuizAttemptCreate, QuizAttemptCreate, QuizTimerResumeCreate

router = APIRouter(prefix="/quizzes", tags=["quizzes"])


@router.get("")
def list_quizzes(_user_id: str = Depends(get_current_user_id)):
    return ok(service.list_quizzes())


@router.get("/attempts/{attempt_id}")
def get_attempt(attempt_id: str, user_id: str = Depends(get_current_user_id)):
    return ok(service.get_attempt(user_id, attempt_id))


@router.get("/topics")
def list_topics(_user_id: str = Depends(get_current_user_id)):
    return ok(service.list_topics())


@router.get("/adaptive-path")
def get_adaptive_path(
    count: int | None = Query(default=10, ge=1, le=20),
    mode: str | None = None,
    topicId: str | None = None,
    user_id: str = Depends(get_current_user_id),
):
    return ok(service.get_adaptive_path(user_id, count=count, mode=mode, topic_id=topicId))


@router.get("/generate")
def generate_quiz(
    count: int | None = Query(default=None, ge=1, le=500),
    difficulty: str = "beginner",
    questionTypes: str = "meaning,reverse,pronunciation,type,fill_blank",
    cefrLevel: str | None = None,
    mode: str | None = None,
    topicId: str | None = None,
    includeLearned: bool = False,
    adaptivePath: bool = False,
    user_id: str = Depends(get_current_user_id),
):
    question_types = [item.strip() for item in questionTypes.split(",") if item.strip()]
    if not adaptivePath and not cefrLevel:
        try:
            from backend.proficiency.service import get_user_proficiency
            prof = get_user_proficiency(user_id)
            if prof and prof.get("overallCefr"):
                cefrLevel = prof["overallCefr"]
        except Exception:
            pass

    return ok(service.generate_quiz(user_id, count, difficulty, question_types, cefrLevel, mode, topicId, includeLearned, adaptivePath))



@router.post("/generated/attempts")
def submit_generated_attempt(payload: GeneratedQuizAttemptCreate, background_tasks: BackgroundTasks, user_id: str = Depends(get_current_user_id)):
    answers = [answer.model_dump() for answer in payload.answers]
    return ok(service.submit_generated_attempt(user_id, payload.quizId, answers, payload.submissionToken, background_tasks))


@router.get("/{quiz_id}")
def get_quiz(quiz_id: str, _user_id: str = Depends(get_current_user_id)):
    return ok(service.get_quiz(quiz_id))


@router.post("/{quiz_id}/resume-timer")
def resume_quiz_timer(quiz_id: str, payload: QuizTimerResumeCreate, user_id: str = Depends(get_current_user_id)):
    return ok(service.resume_quiz_timer(user_id, quiz_id, payload.remainingSeconds))


@router.post("/{quiz_id}/attempts")
def submit_attempt(quiz_id: str, payload: QuizAttemptCreate, background_tasks: BackgroundTasks, user_id: str = Depends(get_current_user_id)):
    answers = [answer.model_dump() for answer in payload.answers]
    return ok(service.submit_attempt(user_id, quiz_id, answers, payload.submissionToken, background_tasks))
