import logging
from uuid import uuid4
from fastapi import HTTPException, status

from backend.database.connection import postgres_db

logger = logging.getLogger(__name__)

# Elo constants
ELO_DEFAULT = 500
ELO_K_NEW = 40
ELO_K_EXPERIENCED = 20
PLACEMENT_QUESTION_COUNT = 25

# CEFR boundaries
CEFR_BOUNDARIES = [
    (1200, "B2"),
    (900, "B1"),
    (600, "A2"),
    (0, "A1"),
]

# In-memory storage for placement sessions (in production this should be in Redis)
# format: { test_id: { "user_id": str, "current_elo": float, "answered_ids": list, "correct_count": int } }
_placement_sessions: dict[str, dict[str, object]] = {}


def default_user_proficiency(*, placement_completed: bool = False) -> dict[str, object]:
    skills = []
    for skill in ["vocabulary", "grammar", "reading", "listening"]:
        skills.append({
            "skill": skill,
            "eloRating": ELO_DEFAULT,
            "cefrLevel": "A1",
            "totalAnswers": 0,
            "correctAnswers": 0,
            "accuracy": 0.0,
        })

    return {
        "skills": skills,
        "overallCefr": elo_to_cefr(ELO_DEFAULT),
        "placementCompleted": placement_completed,
    }


def elo_to_cefr(elo: float) -> str:
    for threshold, cefr in CEFR_BOUNDARIES:
        if elo >= threshold:
            return cefr
    return "A1"


def calculate_elo_update(user_elo: float, question_difficulty: float, is_correct: bool, total_answers: int) -> float:
    k = ELO_K_NEW if total_answers < 30 else ELO_K_EXPERIENCED
    expected = 1 / (1 + 10 ** ((question_difficulty - user_elo) / 400))
    actual = 1.0 if is_correct else 0.0
    return user_elo + k * (actual - expected)


def get_user_proficiency(user_id: str) -> dict[str, object]:
    if postgres_db is None:
        return default_user_proficiency()

    with postgres_db.connect() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT placement_completed FROM profiles WHERE id = %s::uuid", (user_id,))
            row = cur.fetchone()
            placement_completed = bool(row and row["placement_completed"])

            cur.execute(
                """
                SELECT skill, elo_rating, cefr_level, total_answers, correct_answers
                FROM user_proficiency
                WHERE user_id = %s::uuid
                """,
                (user_id,),
            )
            skills = []
            overall_elo = 0.0
            for r in cur.fetchall():
                skills.append({
                    "skill": r["skill"],
                    "eloRating": r["elo_rating"],
                    "cefrLevel": r["cefr_level"],
                    "totalAnswers": r["total_answers"],
                    "correctAnswers": r["correct_answers"],
                    "accuracy": (r["correct_answers"] / r["total_answers"]) * 100 if r["total_answers"] > 0 else 0.0,
                })
                overall_elo += r["elo_rating"]

            if not skills:
                # Defaults
                for skill in ["vocabulary", "grammar", "reading", "listening"]:
                    skills.append({
                        "skill": skill,
                        "eloRating": ELO_DEFAULT,
                        "cefrLevel": "A1",
                        "totalAnswers": 0,
                        "correctAnswers": 0,
                        "accuracy": 0.0,
                    })

            overall_cefr = elo_to_cefr(overall_elo / max(1, len(skills)))

            return {
                "skills": skills,
                "overallCefr": overall_cefr,
                "placementCompleted": placement_completed,
            }


def get_placement_status(user_id: str) -> dict[str, object]:
    prof = get_user_proficiency(user_id)
    return {
        "placementCompleted": prof["placementCompleted"],
        "cefrLevel": prof["overallCefr"] if prof["placementCompleted"] else None,
    }


def _fetch_question_by_elo(current_elo: float, exclude_ids: list[str]) -> dict[str, object] | None:
    # We want to select a question that has a difficulty close to current_elo
    exclude_clause = ""
    params = []
    if exclude_ids:
        exclude_clause = "AND q.id != ALL(%s::uuid[])"
        params.append(exclude_ids)
    params.append(current_elo)

    # Note: dictionary_words based questions might not be in quiz_bank_questions
    # For placement test, we rely on quiz_bank_questions that have difficulty_elo
    with postgres_db.connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT q.id, q.question_text, q.skill, q.cefr_level, q.correct_answer_payload
                FROM quiz_bank_questions q
                WHERE q.question_text IS NOT NULL 
                  AND q.question_text != '' 
                  AND q.skill IN ('vocabulary', 'grammar')
                  {exclude_clause}
                ORDER BY ABS(COALESCE(q.difficulty_elo, 500) - %s) ASC, random()
                LIMIT 1
                """,
                tuple(params),
            )
            q_row = cur.fetchone()
            if not q_row:
                return None

            q_id = str(q_row["id"])
            cur.execute("SELECT id, option_text, is_correct FROM quiz_bank_options WHERE question_id = %s::uuid", (q_id,))
            fetched_options = cur.fetchall()
            options = []
            
            if fetched_options:
                for o in fetched_options:
                    options.append({
                        "id": str(o["id"]),
                        "text": str(o["option_text"]),
                        "is_correct": bool(o["is_correct"]),
                    })
            else:
                import random
                payload = q_row.get("correct_answer_payload") or {}
                correct_answer = payload.get("answer", "")
                if not correct_answer:
                    correct_answer = "Đáp án đúng"
                
                cur.execute(
                    "SELECT meaning FROM dictionary_words WHERE meaning != %s AND meaning IS NOT NULL ORDER BY random() LIMIT 3", 
                    (correct_answer,)
                )
                distractors = [r["meaning"] for r in cur.fetchall()]
                while len(distractors) < 3:
                    distractors.append(f"Lựa chọn khác {len(distractors)}")
                    
                options = [{"id": str(uuid4()), "text": correct_answer, "is_correct": True}]
                for distractor in distractors:
                    options.append({"id": str(uuid4()), "text": distractor, "is_correct": False})
                random.shuffle(options)

            q_text = str(q_row["question_text"])
            if str(q_row["skill"]) == "vocabulary" and not fetched_options:
                q_text = f"Nghĩa của từ '{q_text}' là gì?"

            return {
                "id": q_id,
                "questionText": q_text,
                "options": options,
                "cefrLevel": str(q_row["cefr_level"]),
                "skill": str(q_row["skill"]),
            }


def start_placement_test(user_id: str) -> dict[str, object]:
    test_id = str(uuid4())
    start_elo = 900.0  # B1

    question = _fetch_question_by_elo(start_elo, [])
    if not question:
        raise HTTPException(status_code=500, detail="No questions available for placement test")

    # Keep track of correct options internally so we don't send to client
    q_copy = dict(question)
    q_copy["options"] = [{"id": o["id"], "text": o["text"]} for o in question["options"]]

    _placement_sessions[test_id] = {
        "user_id": user_id,
        "current_elo": start_elo,
        "answered_ids": [],
        "correct_count": 0,
        "current_question": question,  # Keep full question with is_correct
    }

    with postgres_db.connect() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO placement_tests (id, user_id, started_at, status)
                VALUES (%s::uuid, %s::uuid, now(), 'in_progress')
                """,
                (test_id, user_id),
            )

    return {
        "testId": test_id,
        "question": q_copy,
        "totalQuestions": PLACEMENT_QUESTION_COUNT,
    }


def submit_placement_answer(user_id: str, test_id: str, question_id: str, selected_option_id: str) -> dict[str, object]:
    session = _placement_sessions.get(test_id)
    if not session or str(session["user_id"]) != str(user_id):
        raise HTTPException(status_code=404, detail="Placement test session not found or expired")

    curr_q = session.get("current_question")
    if not curr_q or str(curr_q["id"]) != question_id:
        raise HTTPException(status_code=400, detail="Question mismatch")

    is_correct = False
    correct_option_id = ""
    for o in curr_q["options"]:
        if o["is_correct"]:
            correct_option_id = o["id"]
        if o["id"] == selected_option_id and o["is_correct"]:
            is_correct = True

    if is_correct:
        session["correct_count"] += 1

    session["answered_ids"].append(question_id)
    # Update Elo
    session["current_elo"] = calculate_elo_update(
        session["current_elo"],
        curr_q.get("difficulty_elo", 500.0),
        is_correct,
        len(session["answered_ids"]),
    )

    questions_answered = len(session["answered_ids"])
    questions_remaining = PLACEMENT_QUESTION_COUNT - questions_answered

    if questions_remaining > 0:
        next_q = _fetch_question_by_elo(session["current_elo"], session["answered_ids"])
        if next_q:
            session["current_question"] = next_q
            next_q_client = dict(next_q)
            next_q_client["options"] = [{"id": o["id"], "text": o["text"]} for o in next_q["options"]]
            return {
                "isCorrect": is_correct,
                "correctOptionId": correct_option_id,
                "currentElo": session["current_elo"],
                "questionsRemaining": questions_remaining,
                "nextQuestion": next_q_client,
            }

    # Finished
    final_elo = session["current_elo"]
    final_cefr = elo_to_cefr(final_elo)

    with postgres_db.connect() as conn:
        with conn.cursor() as cur:
            # Update test status
            cur.execute(
                """
                UPDATE placement_tests
                SET completed_at = now(), status = 'completed', initial_cefr = %s, initial_elo = %s, total_questions = %s, correct_answers = %s
                WHERE id = %s::uuid
                """,
                (final_cefr, final_elo, questions_answered, session["correct_count"], test_id),
            )
            # Update user_proficiency for each skill (assume equal for now)
            for skill in ["vocabulary", "grammar", "reading"]:
                cur.execute(
                    """
                    INSERT INTO user_proficiency (user_id, skill, elo_rating, cefr_level, total_answers, correct_answers)
                    VALUES (%s::uuid, %s, %s, %s, %s, %s)
                    ON CONFLICT (user_id, skill) DO UPDATE SET
                    elo_rating = EXCLUDED.elo_rating,
                    cefr_level = EXCLUDED.cefr_level,
                    last_updated_at = now()
                    """,
                    (user_id, skill, final_elo, final_cefr, questions_answered, session["correct_count"]),
                )
            
            # Update profile flag
            cur.execute("UPDATE profiles SET placement_completed = TRUE WHERE id = %s::uuid", (user_id,))

    _placement_sessions.pop(test_id, None)

    return {
        "isCorrect": is_correct,
        "correctOptionId": correct_option_id,
        "currentElo": final_elo,
        "questionsRemaining": 0,
        "nextQuestion": None,
        "result": {
            "cefrLevel": final_cefr,
            "eloRating": final_elo,
            "totalQuestions": questions_answered,
            "correctAnswers": session["correct_count"],
        },
    }
