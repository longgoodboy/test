from backend.database.store import AppStore
from backend.database.vocabulary_examples import build_vocabulary_example, infer_vocabulary_part_of_speech
from fastapi import HTTPException
import pytest


def test_vocabulary_flashcard_question_has_meaning_test_options(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    app_store = AppStore()
    words = [
        {"id": "00000000-0000-0000-0000-000000000001", "word": "adapt", "meaning": "thich nghi"},
        {"id": "00000000-0000-0000-0000-000000000002", "word": "brief", "meaning": "ngan gon"},
        {"id": "00000000-0000-0000-0000-000000000003", "word": "create", "meaning": "tao ra"},
        {"id": "00000000-0000-0000-0000-000000000004", "word": "depend", "meaning": "phu thuoc"},
    ]

    question = app_store.build_vocabulary_flashcard_question(words[0], words, question_variant="meaning")

    assert question["type"] == "vocabulary_meaning"
    assert question["frontText"] == "adapt"
    assert question["backText"] == "thich nghi"
    assert question["questionText"] == 'What does "adapt" mean?'
    assert len(question["options"]) == 4
    assert sum(1 for option in question["options"] if option["isCorrect"]) == 1
    assert {option["text"] for option in question["options"]} == {
        "thich nghi",
        "ngan gon",
        "tao ra",
        "phu thuoc",
    }


def test_vocabulary_flashcard_question_omits_placeholder_example(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    app_store = AppStore()
    words = [
        {
            "id": "00000000-0000-0000-0000-000000000001",
            "word": "beach",
            "meaning": "bai bien",
            "example": "I can use 'beach' when talking about environment.",
        },
        {"id": "00000000-0000-0000-0000-000000000002", "word": "bus stop", "meaning": "tram xe buyt"},
        {"id": "00000000-0000-0000-0000-000000000003", "word": "hotel", "meaning": "khach san"},
        {"id": "00000000-0000-0000-0000-000000000004", "word": "ticket", "meaning": "ve"},
    ]

    question = app_store.build_vocabulary_flashcard_question(words[0], words, question_variant="meaning")

    assert question["example"] == ""
    assert question["explanation"] == "beach means bai bien."


@pytest.mark.parametrize(
    ("topic", "word", "part_of_speech", "expected"),
    [
        ("transportation", "driver", "noun", "The driver stopped the bus at the station."),
        ("transportation", "fast", "noun", "The fast train arrived before noon."),
        ("transportation", "park", "noun", "Drivers can park near the station."),
        ("school", "board", "noun", "The teacher drew a timeline on the board."),
        ("travel", "beach", "noun", "We walked along the beach after breakfast."),
        ("travel", "bus stop", "noun", "We waited at the bus stop before visiting the museum."),
    ],
)
def test_vocabulary_example_uses_word_specific_sentences(topic, word, part_of_speech, expected):
    assert build_vocabulary_example(word, topic_slug=topic, part_of_speech=part_of_speech) == expected


def test_vocabulary_part_of_speech_infers_compact_terms():
    assert infer_vocabulary_part_of_speech("fast", topic_slug="transportation", part_of_speech="noun") == "adjective"
    assert infer_vocabulary_part_of_speech("park", topic_slug="transportation", part_of_speech="noun") == "verb"
    assert infer_vocabulary_part_of_speech("park", topic_slug="travel", part_of_speech="noun") == "noun"


def test_vocabulary_flashcard_question_can_ask_for_english_word(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    app_store = AppStore()
    words = [
        {"id": "00000000-0000-0000-0000-000000000001", "word": "hello", "meaning": "xin chao"},
        {"id": "00000000-0000-0000-0000-000000000002", "word": "goodbye", "meaning": "tam biet"},
        {"id": "00000000-0000-0000-0000-000000000003", "word": "thanks", "meaning": "cam on"},
        {"id": "00000000-0000-0000-0000-000000000004", "word": "sorry", "meaning": "xin loi"},
    ]

    question = app_store.build_vocabulary_flashcard_question(words[0], words, question_variant="reverse")

    assert question["type"] == "vocabulary_reverse"
    assert question["questionText"] == 'Which English word means "xin chao"?'
    assert question["correctAnswerText"] == "hello"
    assert {option["text"] for option in question["options"]} == {"hello", "goodbye", "thanks", "sorry"}


def test_vocabulary_flashcard_question_can_ask_word_meaning_pair(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    app_store = AppStore()
    words = [
        {"id": "00000000-0000-0000-0000-000000000001", "word": "adapt", "meaning": "thich nghi"},
        {"id": "00000000-0000-0000-0000-000000000002", "word": "brief", "meaning": "ngan gon"},
        {"id": "00000000-0000-0000-0000-000000000003", "word": "create", "meaning": "tao ra"},
        {"id": "00000000-0000-0000-0000-000000000004", "word": "depend", "meaning": "phu thuoc"},
    ]

    question = app_store.build_vocabulary_flashcard_question(words[0], words, question_variant="pair_match")

    assert question["type"] == "vocabulary_pair_match"
    assert question["questionText"] == "Which word-meaning pair is correct?"
    assert question["correctAnswerText"] == "adapt = thich nghi"
    assert len(question["options"]) == 4
    assert sum(1 for option in question["options"] if option["isCorrect"]) == 1
    actual_pairs = {f'{word["word"]} = {word["meaning"]}' for word in words}
    incorrect_options = [option["text"] for option in question["options"] if not option["isCorrect"]]
    assert question["correctAnswerText"] in actual_pairs
    assert all(option not in actual_pairs for option in incorrect_options)


class FakeVocabularyPostgres:
    def __init__(self, rows_by_call=None):
        self.rows_by_call = list(rows_by_call or [])
        self.calls = []

    def fetch_all(self, query, params=()):
        self.calls.append((query, params))
        if self.rows_by_call:
            return self.rows_by_call.pop(0)
        return []


def test_vocabulary_words_only_treat_correct_answers_as_learned(monkeypatch):
    fake_db = FakeVocabularyPostgres()
    monkeypatch.setattr("backend.database.store.postgres_db", fake_db)
    app_store = AppStore()

    app_store.list_new_vocabulary_words(
        "00000000-0000-0000-0000-000000000010",
        "A1",
        20,
        "00000000-0000-0000-0000-000000000020",
    )

    query = fake_db.calls[0][0]
    assert "latest_answer" in query
    assert "order by attempt.created_at desc, answer.created_at desc" in query
    assert "latest_answer.is_correct = true" in query
    assert "q.explanation" in query
    assert "q.question_payload ->> 'example'" in query
    assert "q.question_payload ->> 'partOfSpeech'" in query
    assert "q.correct_answer_payload ->> 'answer'" in query
    assert "dw.example like 'I can use %% when talking about %%.'" in query


def test_vocabulary_words_rewrite_low_quality_examples(monkeypatch):
    fake_db = FakeVocabularyPostgres(
        rows_by_call=[
            [
                {
                    "id": "00000000-0000-0000-0000-000000000001",
                    "word": "fast",
                    "word_key": "fast",
                    "lemma_key": "fast",
                    "type": "noun",
                    "meaning": "nhanh",
                    "example": "The passenger checked the fast before leaving.",
                    "pronunciation": "",
                    "difficulty_level": "a1",
                    "topic_slug": "transportation",
                    "topic_name": "Transportation",
                },
                {
                    "id": "00000000-0000-0000-0000-000000000002",
                    "word": "driver",
                    "word_key": "driver",
                    "lemma_key": "driver",
                    "type": "noun",
                    "meaning": "tai xe",
                    "example": "The passenger checked the driver before leaving.",
                    "pronunciation": "",
                    "difficulty_level": "a1",
                    "topic_slug": "transportation",
                    "topic_name": "Transportation",
                },
            ],
        ]
    )
    monkeypatch.setattr("backend.database.store.postgres_db", fake_db)
    app_store = AppStore()

    rows = app_store.list_new_vocabulary_words(
        "00000000-0000-0000-0000-000000000010",
        "A1",
        2,
        "00000000-0000-0000-0000-000000000020",
        include_learned=True,
    )

    assert rows[0]["type"] == "adjective"
    assert rows[0]["example"] == "The fast train arrived before noon."
    assert rows[1]["example"] == "The driver stopped the bus at the station."


def test_vocabulary_topic_level_mastered_does_not_fill_from_other_topics(monkeypatch):
    topic_id = "00000000-0000-0000-0000-000000000020"
    fake_db = FakeVocabularyPostgres(
        rows_by_call=[
            [],
            [
                {
                    "id": "00000000-0000-0000-0000-000000000001",
                    "word": "adapt",
                    "meaning": "thich nghi",
                    "type": "verb",
                    "example": "",
                    "pronunciation": "",
                    "difficulty_level": "beginner",
                }
            ],
        ]
    )
    monkeypatch.setattr("backend.database.store.postgres_db", fake_db)
    app_store = AppStore()

    with pytest.raises(HTTPException) as error:
        app_store.generate_quiz(
            "00000000-0000-0000-0000-000000000010",
            count=20,
            cefr_level="A1",
            mode="vocabulary",
            topic_id=topic_id,
        )

    assert error.value.status_code == 409
    assert error.value.detail["code"] == "VOCABULARY_TOPIC_LEVEL_MASTERED"
    assert all("q.topic_id = %s::uuid" in query for query, _params in fake_db.calls)
