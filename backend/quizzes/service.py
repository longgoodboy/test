from backend.database.store import store


def list_quizzes() -> list[dict[str, object]]:
    return store.list_quizzes()


def list_topics() -> list[dict[str, object]]:
    return store.list_topics()


def get_adaptive_path(user_id: str, count: int | None = None, mode: str | None = None, topic_id: str | None = None) -> dict[str, object]:
    return store.get_adaptive_quiz_path_preview(user_id, count=count, mode=mode, topic_id=topic_id)


def get_quiz(quiz_id: str) -> dict[str, object]:
    return store.get_quiz(quiz_id)


def submit_attempt(user_id: str, quiz_id: str, answers: list[dict[str, str]], submission_token: str | None = None, background_tasks: object | None = None) -> dict[str, object]:
    return store.submit_attempt(user_id, quiz_id, answers, submission_token, background_tasks)


def resume_quiz_timer(user_id: str, quiz_id: str, remaining_seconds: int) -> dict[str, object]:
    return store.resume_quiz_timer(user_id, quiz_id, remaining_seconds)


def generate_quiz(user_id: str, count: int | None, difficulty: str, question_types: list[str], cefr_level: str | None = None, mode: str | None = None, topic_id: str | None = None, include_learned: bool = False, adaptive_path: bool = False) -> dict[str, object]:
    return store.generate_quiz(user_id, count=count, difficulty=difficulty, question_types=question_types, cefr_level=cefr_level, mode=mode, topic_id=topic_id, include_learned=include_learned, adaptive_path=adaptive_path)



def submit_generated_attempt(user_id: str, quiz_id: str, answers: list[dict[str, str]], submission_token: str | None = None, background_tasks: object | None = None) -> dict[str, object]:
    return store.submit_generated_attempt(user_id, quiz_id, answers, submission_token, background_tasks)


def get_attempt(user_id: str, attempt_id: str) -> dict[str, object]:
    return store.format_attempt(attempt_id, user_id=user_id)
