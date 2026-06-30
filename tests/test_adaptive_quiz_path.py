from backend.database.store import AppStore


USER_ID = "00000000-0000-0000-0000-000000000010"


def quiz_details(levels: list[str], correct: bool = True) -> list[dict[str, object]]:
    return [
        {
            "questionId": f"q-{index}",
            "questionText": "Question",
            "selectedOptionId": f"o-{index}",
            "selectedOptionText": "Selected",
            "correctOptionId": f"c-{index}",
            "correctOptionText": "Correct",
            "isCorrect": correct,
            "skill": "vocabulary",
            "cefrLevel": level,
        }
        for index, level in enumerate(levels, start=1)
    ]


def test_adaptive_path_starts_probe_after_three_strong_quizzes(monkeypatch):
    monkeypatch.setattr("backend.database.store.postgres_db", None)
    app_store = AppStore()

    preview = app_store.get_adaptive_quiz_path_preview(USER_ID, count=10, mode="vocabulary")
    assert preview["nextQuiz"]["distribution"] == {"A1": 10}

    for _ in range(3):
        preview = app_store.get_adaptive_quiz_path_preview(USER_ID, count=10, mode="vocabulary")
        result = app_store.update_adaptive_path_after_attempt(USER_ID, preview, quiz_details(["A1"] * 10))

    assert result is not None
    assert result["action"] == "start_probe"
    assert result["nextQuiz"]["distribution"] == {"A1": 7, "A2": 3}


def test_adaptive_path_increases_probe_when_stretch_questions_are_correct(monkeypatch):
    monkeypatch.setattr("backend.database.store.postgres_db", None)
    app_store = AppStore()

    for _ in range(3):
        preview = app_store.get_adaptive_quiz_path_preview(USER_ID, count=10, mode="vocabulary")
        app_store.update_adaptive_path_after_attempt(USER_ID, preview, quiz_details(["A1"] * 10))

    preview = app_store.get_adaptive_quiz_path_preview(USER_ID, count=10, mode="vocabulary")
    result = app_store.update_adaptive_path_after_attempt(
        USER_ID,
        preview,
        quiz_details(["A1"] * 7 + ["A2"] * 3),
    )

    assert result is not None
    assert result["action"] == "increase_probe"
    assert result["nextQuiz"]["distribution"] == {"A1": 4, "A2": 6}


def test_adaptive_path_preview_uses_planner_selection(monkeypatch):
    monkeypatch.setattr("backend.database.store.postgres_db", None)
    app_store = AppStore()
    monkeypatch.setattr(
        app_store,
        "list_adaptive_topic_options",
        lambda: [
            {
                "id": "topic-reading",
                "slug": "daily-routines",
                "name": "Daily Routines",
                "description": "Everyday actions and schedules",
                "availableModes": ["reading"],
            }
        ],
    )

    def fake_plan(context):
        assert context["topics"][0]["availableModes"] == ["reading"]
        return {
            "mode": "reading",
            "topicId": "topic-reading",
            "topicName": "Daily Routines",
            "reason": "Reading needs the next practice step.",
            "nodeTitle": "Daily Routines",
        }, "llm"

    monkeypatch.setattr("backend.database.store.generate_adaptive_quiz_plan", fake_plan)

    preview = app_store.get_adaptive_quiz_path_preview(USER_ID, count=10)

    assert preview["source"] == "llm"
    assert preview["mode"] == "reading"
    assert preview["selectedTopicName"] == "Daily Routines"
    assert preview["pathMap"]["nodes"][0]["status"] == "active"
    assert preview["pathMap"]["nodes"][0]["mode"] == "reading"


def test_adaptive_path_can_select_mixed_vocabulary_without_topic_vocab(monkeypatch):
    monkeypatch.setattr("backend.database.store.postgres_db", None)
    monkeypatch.setattr("backend.quests.generator.settings.mistral_api_key", "")
    app_store = AppStore()
    monkeypatch.setattr(
        app_store,
        "list_adaptive_topic_options",
        lambda: [
            {
                "id": "topic-reading",
                "slug": "daily-routines",
                "name": "Daily Routines",
                "description": "Everyday actions and schedules",
                "availableModes": ["reading"],
            },
            {
                "id": "topic-listening",
                "slug": "travel",
                "name": "Travel",
                "description": "Travel listening practice",
                "availableModes": ["listening"],
            },
        ],
    )
    monkeypatch.setattr(app_store, "has_adaptive_vocabulary_bank", lambda: True)

    global_state = app_store.get_adaptive_path_state(USER_ID, "buddy_path", None)
    global_state["metadata"] = {
        "recentResults": [
            {"mode": "listening", "accuracy": 90},
            {"mode": "reading", "accuracy": 85},
        ]
    }
    app_store.save_adaptive_path_state(global_state)

    preview = app_store.get_adaptive_quiz_path_preview(USER_ID, count=10)

    assert preview["source"] == "fallback"
    assert preview["mode"] == "vocabulary"
    assert preview["topicId"] is None
    assert preview["selectedTopicName"] == "Vocabulary Mix"
    assert preview["pathMap"]["nodes"][0]["mode"] == "vocabulary"


def test_adaptive_passage_quiz_uses_one_passage(monkeypatch):
    passage_id = "00000000-0000-0000-0000-000000000021"
    question_ids = [
        "00000000-0000-0000-0000-000000000101",
        "00000000-0000-0000-0000-000000000102",
    ]

    class FakePostgres:
        def fetch_one(self, query, params):
            assert "from reading_passages rp" in query
            assert params[0] == "A1"
            assert params[-1] == "reading"
            return {
                "id": passage_id,
                "title": "Technology: A Simple Timetable 3",
                "content": "One clean passage only.",
                "audio_text": "One clean passage only.",
            }

        def fetch_all(self, query, params):
            if "from quiz_bank_questions" in query:
                assert params[0] == passage_id
                return [
                    {
                        "id": question_ids[0],
                        "passage_id": passage_id,
                        "dictionary_word_id": None,
                        "subtype": "main_idea",
                        "skill": "reading",
                        "interaction_type": "multiple_choice",
                        "question_text": "What is the passage about?",
                        "correct_answer_payload": {},
                        "question_payload": {},
                        "explanation": "",
                    },
                    {
                        "id": question_ids[1],
                        "passage_id": passage_id,
                        "dictionary_word_id": None,
                        "subtype": "detail",
                        "skill": "reading",
                        "interaction_type": "multiple_choice",
                        "question_text": "Which detail is mentioned?",
                        "correct_answer_payload": {},
                        "question_payload": {},
                        "explanation": "",
                    },
                ]
            if "from quiz_bank_options" in query:
                return [
                    {"id": "o1", "question_id": question_ids[0], "option_text": "Technology", "is_correct": True},
                    {"id": "o2", "question_id": question_ids[0], "option_text": "Sports", "is_correct": False},
                    {"id": "o3", "question_id": question_ids[1], "option_text": "A timetable", "is_correct": True},
                    {"id": "o4", "question_id": question_ids[1], "option_text": "A menu", "is_correct": False},
                ]
            return []

    monkeypatch.setattr("backend.database.store.postgres_db", FakePostgres())
    app_store = AppStore()

    questions, title, content, audio_text, selected_passage_id = app_store.build_adaptive_passage_questions(
        {"A1": 10},
        mode="reading",
        topic_id="00000000-0000-0000-0000-000000000020",
    )

    assert selected_passage_id == passage_id
    assert title == "Technology: A Simple Timetable 3"
    assert content == "One clean passage only."
    assert audio_text == "One clean passage only."
    assert {question["passageId"] for question in questions} == {passage_id}


def test_adaptive_path_retries_same_reading_topic_after_low_score(monkeypatch):
    monkeypatch.setattr("backend.database.store.postgres_db", None)
    app_store = AppStore()
    monkeypatch.setattr(
        app_store,
        "list_adaptive_topic_options",
        lambda: [
            {
                "id": "topic-reading",
                "slug": "technology",
                "name": "Technology",
                "description": "Digital tools",
                "availableModes": ["reading"],
            }
        ],
    )
    global_state = app_store.get_adaptive_path_state(USER_ID, "buddy_path", None)
    global_state["metadata"] = {
        "recentResults": [
            {
                "mode": "reading",
                "topicId": "topic-reading",
                "topicName": "Technology",
                "accuracy": 30,
                "passageId": "old-passage",
            }
        ]
    }
    app_store.save_adaptive_path_state(global_state)
    monkeypatch.setattr(
        "backend.database.store.generate_adaptive_quiz_plan",
        lambda _context: (_ for _ in ()).throw(AssertionError("planner should not override a low-score reading retry")),
    )

    preview = app_store.get_adaptive_quiz_path_preview(USER_ID, count=10)

    assert preview["source"] == "review"
    assert preview["mode"] == "reading"
    assert preview["topicId"] == "topic-reading"
    assert preview["selectedTopicName"] == "Technology"
