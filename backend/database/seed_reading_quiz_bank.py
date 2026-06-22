from __future__ import annotations

import argparse
import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings


LEVELS = ("A1", "A2", "B1", "B2")
PASSAGES_PER_LEVEL_TOPIC = 4
QUESTIONS_PER_PASSAGE = 8
SOURCE = "generated-reading-v1"
DIFFICULTY_SCORE = {"A1": 1, "A2": 2, "B1": 3, "B2": 4}

PEOPLE = ("Mina", "Leo", "Sara", "Tom")
DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday")
PLACES = ("classroom", "club room", "library", "community center")
RESULTS = ("a short note", "a simple chart", "a class poster", "a shared checklist")


def content_hash(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()


def word_count(text: str) -> int:
    return len(text.replace("\n", " ").split())


def clean_word(value: str) -> str:
    return value.strip() or "topic"


def rotate_options(correct: str, distractors: list[str], offset: int) -> list[dict[str, Any]]:
    unique: list[str] = []
    for item in [correct, *distractors]:
        if item and item not in unique:
            unique.append(item)
    while len(unique) < 4:
        unique.append(f"Not stated option {len(unique)}")
    unique = unique[:4]
    correct_value = unique[0]
    rotated = unique[offset % 4 :] + unique[: offset % 4]
    return [
        {"text": text, "is_correct": text == correct_value, "order_index": index}
        for index, text in enumerate(rotated, start=1)
    ]


def question(
    subtype: str,
    text: str,
    correct: str,
    distractors: list[str],
    explanation: str,
    offset: int,
) -> dict[str, Any]:
    return {
        "subtype": subtype,
        "question_text": text,
        "correct": correct,
        "explanation": explanation,
        "options": rotate_options(correct, distractors, offset),
    }


def pick_words(words: list[str], start: int, count: int) -> list[str]:
    if not words:
        words = ["learn", "plan", "share", "practice", "change", "support"]
    return [clean_word(words[(start + index) % len(words)]) for index in range(count)]


def build_passage(topic: dict[str, str], level: str, variant: int, words: list[str]) -> dict[str, Any]:
    topic_name = topic["name"]
    topic_lower = topic_name.lower()
    description = topic["description"].rstrip(".")
    person = PEOPLE[variant - 1]
    day = DAYS[variant - 1]
    place = PLACES[variant - 1]
    result = RESULTS[variant - 1]
    terms = pick_words(words, (variant - 1) * 3, 8)
    focus_word = terms[3]
    contrast_word = terms[4]

    if level == "A1":
        title = f"{topic_name}: A Simple Study Note {variant}"
        content = (
            f"{person} studies {topic_lower} on {day}. The lesson is in the {place}. "
            f"The class uses easy words: {terms[0]}, {terms[1]}, and {terms[2]}. "
            f"{person} looks, listens, and writes one sentence. The teacher asks the class to make {result}. "
            f"At the end, {person} can say two new words about {topic_lower}."
        )
        main_idea = f"a simple lesson about {topic_lower}"
        key_detail = f"The lesson is in the {place}."
        reason = f"to learn easy words about {topic_lower}"
        inference = f"{person} is learning basic vocabulary."
    elif level == "A2":
        title = f"{topic_name}: A Small Class Project {variant}"
        content = (
            f"On {day}, {person} joins a small project about {topic_lower} in the {place}. "
            f"The group reads a short text about {description.lower()}. They underline useful words such as "
            f"{terms[0]}, {terms[1]}, {terms[2]}, and {focus_word}.\n\n"
            f"After reading, each student chooses one example from daily life. {person} explains the example to a partner, "
            f"then the group makes {result}. The project is not difficult, but it helps students remember the words because "
            f"they use them in clear sentences."
        )
        main_idea = f"students use a small project to practise {topic_lower}"
        key_detail = f"They underline useful words from a short text."
        reason = "because they use the words in clear sentences"
        inference = "the project connects vocabulary with real examples"
    elif level == "B1":
        title = f"{topic_name}: Comparing Everyday Choices {variant}"
        content = (
            f"The {place} group meets on {day} to discuss {topic_lower}. Their teacher gives them two short cases from "
            f"everyday life and asks them to compare the choices people make. The first case includes {terms[0]}, "
            f"{terms[1]}, and {terms[2]}; the second case focuses on {focus_word}, {contrast_word}, and {terms[5]}.\n\n"
            f"{person} notices that the two cases look similar at first, but the reasons behind them are different. "
            f"One person acts quickly because the situation is familiar, while another asks for advice before deciding. "
            f"The group records evidence from the text instead of guessing.\n\n"
            f"By the end of the lesson, the students prepare {result}. They agree that good reading is not only finding "
            f"single words. It also means following the writer's purpose, comparing details, and checking which idea is "
            f"actually supported by the passage."
        )
        main_idea = f"students compare cases and use evidence while reading about {topic_lower}"
        key_detail = "The group records evidence from the text instead of guessing."
        reason = "to avoid guessing and support their answers with evidence"
        inference = "the teacher wants students to justify their answers"
    else:
        title = f"{topic_name}: Evidence, Context, and Wider Implications {variant}"
        content = (
            f"In a seminar on {topic_lower}, students examine a short article that presents {description.lower()} as more "
            f"than a list of isolated facts. The article opens with a familiar example involving {terms[0]} and {terms[1]}, "
            f"then gradually introduces a more complex tension between {terms[2]}, {focus_word}, and {contrast_word}. "
            f"Rather than telling readers what to think, the writer arranges the details so that a pattern becomes visible.\n\n"
            f"During the discussion on {day}, {person} argues that the article's strongest point is its use of contrast. "
            f"A practical benefit is presented first, but the following paragraph questions whether that benefit is equally "
            f"available to everyone. This shift makes the reader reconsider an assumption that seemed reasonable at the start.\n\n"
            f"The group then studies the wording of the final paragraph. The writer does not reject the main idea; instead, "
            f"the writer narrows it. A solution may work in one setting, yet it needs adjustment when the audience, resources, "
            f"or long-term effects change. Students mark phrases that signal caution, cause, and consequence.\n\n"
            f"For their final task, the class prepares {result}. They must identify the writer's purpose, distinguish stated "
            f"facts from implied claims, and choose answers that match the evidence. The exercise feels demanding, but it "
            f"shows why advanced reading depends on inference, structure, and careful attention to context."
        )
        main_idea = f"advanced readers examine evidence and implications in a text about {topic_lower}"
        key_detail = "Students mark phrases that signal caution, cause, and consequence."
        reason = "to distinguish stated facts from implied claims"
        inference = "the writer supports a careful, conditional view rather than a simple yes-or-no answer"

    questions = [
        question(
            "main_idea",
            "What is the passage mainly about?",
            main_idea,
            [
                f"a personal story with no link to {topic_lower}",
                "a list of unrelated grammar rules",
                "a debate about changing schools",
            ],
            "The whole passage focuses on the reading task and the topic, not on one small detail.",
            variant,
        ),
        question(
            "detail",
            f"Where does the lesson or discussion take place?",
            f"in the {place}",
            ["at a train station", "in a shop", "at home"],
            f"The passage says the activity happens in the {place}.",
            variant + 1,
        ),
        question(
            "detail",
            f"Which word is mentioned in the passage?",
            focus_word,
            [f"{focus_word}ing", "unrelated", "yesterday"],
            f"The word '{focus_word}' appears directly in the passage.",
            variant + 2,
        ),
        question(
            "purpose",
            "Why do the students record or prepare their final work?",
            reason,
            ["to avoid reading the passage", "to copy answers from another class", "to finish without checking details"],
            "The passage links the final task with using evidence and remembering or interpreting the text.",
            variant + 3,
        ),
        question(
            "inference",
            "What can be inferred from the passage?",
            inference,
            [
                "the students already know every answer before reading",
                "the teacher wants only fast answers",
                "the topic is not connected to language learning",
            ],
            "This answer follows from the actions and aims described in the passage.",
            variant,
        ),
        question(
            "vocabulary_in_context",
            f"In the passage, the word '{contrast_word}' is used as...",
            f"a topic word connected with {topic_lower}",
            ["a person's name", "a number", "a place outside the text"],
            "The word is grouped with other vocabulary from the same topic.",
            variant + 1,
        ),
        question(
            "reference",
            "What does 'the group' refer to in the passage?",
            "the students working together",
            ["the words in a dictionary", "the final answers only", "people outside the lesson"],
            "The passage uses 'the group' for the students who read and discuss together.",
            variant + 2,
        ),
        question(
            "supported_statement",
            "Which statement is best supported by the passage?",
            key_detail,
            [
                "The class ignores the text.",
                "The activity has no final task.",
                "The passage says all answers are guesses.",
            ],
            "This statement is explicitly supported by the passage.",
            variant + 3,
        ),
    ]

    return {
        "title": title,
        "content": content,
        "word_count": word_count(content),
        "questions": questions,
    }


def backup_existing(cur: Any) -> Path:
    backup_dir = Path(__file__).resolve().parent / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    backup_path = backup_dir / f"reading_quiz_bank_backup_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.json"
    payload: dict[str, Any] = {"created_at": datetime.now(UTC).isoformat(), "tables": {}}
    for table in ("reading_passages", "quiz_bank_questions", "quiz_bank_options"):
        cur.execute(f"select * from {table}")
        payload["tables"][table] = [dict(row) for row in cur.fetchall()]
    backup_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
    return backup_path


def load_topics(cur: Any) -> list[dict[str, str]]:
    cur.execute(
        """
        select id::text, slug, name, description
        from quiz_topics
        where is_active = true
        order by display_order, name
        """
    )
    return [dict(row) for row in cur.fetchall()]


def load_vocab_by_topic_level(cur: Any) -> dict[tuple[str, str], list[str]]:
    cur.execute(
        """
        select
          t.slug,
          dw.cefr_level,
          dw.word
        from dictionary_words dw
        join dictionary_word_topics dwt on dwt.dictionary_word_id = dw.id
        join quiz_topics t on t.id = dwt.topic_id
        where dw.is_active = true
          and dw.cefr_level = any(%s)
        order by t.slug, dw.cefr_level, dw.word
        """,
        (list(LEVELS),),
    )
    result: dict[tuple[str, str], list[str]] = {}
    for row in cur.fetchall():
        result.setdefault((row["slug"], row["cefr_level"]), []).append(row["word"])
    return result


def clean_reading_data(cur: Any) -> dict[str, int]:
    cur.execute(
        """
        update quiz_session_questions
        set bank_question_id = null,
            passage_id = null,
            skill = null,
            interaction_type = null,
            subtype = null
        where skill = 'reading'
           or passage_id is not null
           or bank_question_id in (select id from quiz_bank_questions where skill = 'reading')
        """
    )
    detached_sessions = cur.rowcount

    cur.execute(
        """
        delete from quiz_bank_options o
        using quiz_bank_questions q
        where o.question_id = q.id
          and q.skill = 'reading'
        """
    )
    deleted_options = cur.rowcount

    cur.execute("delete from quiz_bank_questions where skill = 'reading'")
    deleted_questions = cur.rowcount

    cur.execute("delete from reading_passages")
    deleted_passages = cur.rowcount

    cur.execute(
        """
        delete from quiz_bank_options o
        where not exists (
          select 1
          from quiz_bank_questions q
          where q.id = o.question_id
        )
        """
    )
    deleted_orphan_options = cur.rowcount

    return {
        "detached_session_questions": detached_sessions,
        "deleted_reading_options": deleted_options,
        "deleted_reading_questions": deleted_questions,
        "deleted_reading_passages": deleted_passages,
        "deleted_orphan_options": deleted_orphan_options,
    }


def insert_dataset(cur: Any, topics: list[dict[str, str]], vocab: dict[tuple[str, str], list[str]]) -> dict[str, int]:
    passage_rows: list[tuple[Any, ...]] = []
    question_rows: list[tuple[Any, ...]] = []
    option_rows: list[tuple[Any, ...]] = []

    for topic in topics:
        for level in LEVELS:
            words = vocab.get((topic["slug"], level), [])
            for variant in range(1, PASSAGES_PER_LEVEL_TOPIC + 1):
                passage = build_passage(topic, level, variant, words)
                passage_id = str(uuid4())
                external_id = f"{SOURCE}:{topic['slug']}:{level}:passage-{variant}"
                passage_rows.append(
                    (
                        passage_id,
                        topic["id"],
                        level,
                        passage["title"],
                        passage["content"],
                        passage["word_count"],
                        passage["content"],
                        json.dumps(
                            {
                                "source": SOURCE,
                                "externalId": external_id,
                                "topicSlug": topic["slug"],
                                "variant": variant,
                                "questionsPerPassage": QUESTIONS_PER_PASSAGE,
                            },
                            ensure_ascii=False,
                        ),
                    )
                )

                for question_index, item in enumerate(passage["questions"], start=1):
                    question_id = str(uuid4())
                    question_external_id = f"{external_id}:q-{question_index}"
                    correct_text = item["correct"]
                    question_rows.append(
                        (
                            question_id,
                            topic["id"],
                            passage_id,
                            level,
                            item["subtype"],
                            "Choose the best answer based on the passage.",
                            item["question_text"],
                            item["explanation"],
                            DIFFICULTY_SCORE[level],
                            json.dumps(
                                {
                                    "source": SOURCE,
                                    "passageExternalId": external_id,
                                    "questionNumber": question_index,
                                    "questionType": item["subtype"],
                                },
                                ensure_ascii=False,
                            ),
                            json.dumps({"text": correct_text}, ensure_ascii=False),
                            question_external_id,
                            content_hash(question_external_id, item["question_text"], correct_text),
                        )
                    )

                    for option in item["options"]:
                        option_rows.append(
                            (
                                question_id,
                                option["text"],
                                option["order_index"],
                                option["is_correct"],
                                json.dumps({"source": SOURCE}, ensure_ascii=False),
                            )
                        )

    cur.executemany(
        """
        insert into reading_passages (
          id, topic_id, cefr_level, title, content, word_count, audio_text,
          status, metadata, created_at, updated_at
        )
        values (%s::uuid, %s::uuid, %s, %s, %s, %s, %s, 'published', %s::jsonb, now(), now())
        """,
        passage_rows,
    )
    cur.executemany(
        """
        insert into quiz_bank_questions (
          id, topic_id, passage_id, cefr_level, skill, interaction_type, subtype,
          instruction, question_text, explanation, difficulty, question_payload,
          correct_answer_payload, status, external_id, content_hash, created_at, updated_at
        )
        values (
          %s::uuid, %s::uuid, %s::uuid, %s, 'reading', 'multiple_choice', %s,
          %s, %s, %s, %s, %s::jsonb, %s::jsonb, 'published', %s, %s, now(), now()
        )
        """,
        question_rows,
    )
    cur.executemany(
        """
        insert into quiz_bank_options (
          question_id, option_text, order_index, is_correct, metadata, created_at
        )
        values (%s::uuid, %s, %s, %s, %s::jsonb, now())
        """,
        option_rows,
    )

    return {
        "inserted_passages": len(passage_rows),
        "inserted_questions": len(question_rows),
        "inserted_options": len(option_rows),
    }


def verify_counts(cur: Any) -> list[dict[str, Any]]:
    cur.execute(
        """
        select
          t.slug,
          rp.cefr_level,
          count(distinct rp.id) as passages,
          count(distinct q.id) as questions
        from reading_passages rp
        join quiz_topics t on t.id = rp.topic_id
        left join quiz_bank_questions q on q.passage_id = rp.id and q.skill = 'reading'
        group by t.slug, rp.cefr_level
        order by t.slug, rp.cefr_level
        """
    )
    return [dict(row) for row in cur.fetchall()]


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed generated CEFR reading passages and quiz questions.")
    parser.add_argument("--dry-run", action="store_true", help="Generate counts but do not write to the database.")
    args = parser.parse_args()

    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            topics = load_topics(cur)
            vocab = load_vocab_by_topic_level(cur)
            expected_passages = len(topics) * len(LEVELS) * PASSAGES_PER_LEVEL_TOPIC
            expected_questions = expected_passages * QUESTIONS_PER_PASSAGE
            print(f"active_topics={len(topics)}")
            print(f"expected_passages={expected_passages}")
            print(f"expected_questions={expected_questions}")
            print(f"expected_options={expected_questions * 4}")

            if args.dry_run:
                conn.rollback()
                return

            backup_path = backup_existing(cur)
            cleanup = clean_reading_data(cur)
            inserted = insert_dataset(cur, topics, vocab)
            counts = verify_counts(cur)
            conn.commit()

    print(f"backup_path={backup_path}")
    for key, value in cleanup.items():
        print(f"{key}={value}")
    for key, value in inserted.items():
        print(f"{key}={value}")
    print("coverage_rows=" + str(len(counts)))
    missing = [
        row
        for row in counts
        if int(row["passages"]) < PASSAGES_PER_LEVEL_TOPIC
        or int(row["questions"]) < PASSAGES_PER_LEVEL_TOPIC * QUESTIONS_PER_PASSAGE
    ]
    print("coverage_ok=" + str(not missing))
    if missing:
        print(json.dumps(missing, ensure_ascii=False, indent=2, default=str))


if __name__ == "__main__":
    main()
