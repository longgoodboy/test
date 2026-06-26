import re

from backend.database.seed_reading_quiz_bank import QUESTIONS_PER_PASSAGE, build_passage


TOPIC = {
    "id": "topic-id",
    "slug": "science",
    "name": "Science",
    "description": "facts about the natural world",
}
WORDS = ["earth", "fact", "fire", "water", "light", "plant", "animal", "energy"]


def quoted_phrases(text: str) -> list[str]:
    return re.findall(r"'([^']+)'", text)


def test_a1_questions_only_use_details_from_the_a1_passage():
    passage = build_passage(TOPIC, "A1", 3, WORDS)

    assert len(passage["questions"]) == QUESTIONS_PER_PASSAGE
    assert "the group" not in " ".join(question["question_text"].lower() for question in passage["questions"])

    content = passage["content"].lower()
    for item in passage["questions"]:
        for phrase in quoted_phrases(item["question_text"]):
            assert phrase.lower() in content


def test_question_quoted_references_exist_in_each_generated_level():
    for level in ("A1", "A2", "B1", "B2"):
        passage = build_passage(TOPIC, level, 1, WORDS)
        content = passage["content"].lower()

        assert len(passage["questions"]) == QUESTIONS_PER_PASSAGE
        for item in passage["questions"]:
            for phrase in quoted_phrases(item["question_text"]):
                assert phrase.lower() in content


def test_reading_question_mix_varies_by_level():
    a1_subtypes = {item["subtype"] for item in build_passage(TOPIC, "A1", 1, WORDS)["questions"]}
    b2_subtypes = {item["subtype"] for item in build_passage(TOPIC, "B2", 1, WORDS)["questions"]}

    assert {"detail", "vocabulary_scan", "detail_action", "reference"} <= a1_subtypes
    assert {"purpose", "inference", "reference", "supported_statement"} <= b2_subtypes


def test_passage_shapes_vary_by_topic_and_variant():
    family = {"id": "family-id", "slug": "family", "name": "Family", "description": "Family members and relationships"}
    food = {"id": "food-id", "slug": "food-and-drinks", "name": "Food and Drinks", "description": "Meals, drinks, and ordering food"}

    family_passage = build_passage(family, "A1", 1, WORDS)
    food_passage = build_passage(food, "A1", 2, WORDS)

    assert "family photo wall" in family_passage["content"]
    assert "lunch special" in food_passage["content"]
    assert family_passage["content"] != food_passage["content"]
    assert family_passage["source_references"]["graded_reading_formats"]


def test_reading_templates_are_stable_and_present():
    first_passage = build_passage(TOPIC, "B1", 2, WORDS)
    second_passage = build_passage(TOPIC, "B1", 2, WORDS)

    first_templates = {
        item["subtype"]: item.get("template_id")
        for item in first_passage["questions"]
        if item["subtype"] in {"main_idea", "vocabulary_scan", "inference", "reference", "supported_statement"}
    }
    second_templates = {
        item["subtype"]: item.get("template_id")
        for item in second_passage["questions"]
        if item["subtype"] in {"main_idea", "vocabulary_scan", "inference", "reference", "supported_statement"}
    }

    assert first_templates == second_templates
    assert all(template_id for template_id in first_templates.values())
