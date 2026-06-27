from backend.database.store import AppStore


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
