from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
UTC = timezone.utc
from pathlib import Path
from typing import Any
from uuid import uuid4

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings


LEVELS = ("A1", "A2", "B1", "B2")
PASSAGES_PER_LEVEL_TOPIC = 6
QUESTIONS_PER_PASSAGE = 7
SOURCE = "generated-listening-v1"
DIFFICULTY_SCORE = {"A1": 1, "A2": 2, "B1": 3, "B2": 4}
SOURCE_REFERENCES = {
    "listening_level_descriptors": [
        "https://learnenglish.britishcouncil.org/free-resources/listening",
    ],
    "listening_task_formats": [
        "https://www.cambridgeenglish.org/exams-and-tests/qualifications/key/format/",
        "https://www.cambridgeenglish.org/exams-and-tests/qualifications/preliminary/format/",
        "https://www.cambridgeenglish.org/exams-and-tests/qualifications/first/format/",
    ],
}

SPEAKER_PAIRS = (
    ("Mia", "Ben"),
    ("Lena", "Omar"),
    ("Nora", "Jack"),
    ("Ivy", "Sam"),
    ("Ava", "Noah"),
    ("Ruby", "Ken"),
    ("Emma", "Luis"),
    ("Sofia", "Daniel"),
)
TIMES = ("nine fifteen", "two thirty", "Friday morning", "after lunch", "ten o'clock", "Wednesday afternoon", "before class", "at the weekend")
PLACES = ("school library", "language club", "community hall", "online study room", "student cafe", "science room", "training center", "main classroom")
TASKS = ("a short checklist", "a shared note", "a class message", "a simple plan", "a two-minute summary", "a group poster", "a short voice reply", "a table of key points")
MAIN_IDEA_QUESTIONS = (
    "What is the recording mainly about?",
    "What is the main topic of the audio?",
    "Which title best matches the recording?",
    "What are the speakers mostly discussing?",
)
PLACE_QUESTIONS = (
    "Where does the activity take place?",
    "Where will the people meet or study?",
    "Which place is mentioned in the recording?",
    "Where is the session arranged?",
)
TIME_QUESTIONS = (
    "When does the activity start or happen?",
    "What time or day is mentioned?",
    "When should the listener pay attention?",
    "When is the session planned?",
)
WORD_QUESTIONS = (
    "Which word is mentioned in the recording?",
    "Which topic word do you hear?",
    "Which word is part of the audio?",
    "Which word appears in the speakers' conversation?",
)
PURPOSE_QUESTIONS = (
    "Why do the speakers want students to do the final task?",
    "What is the purpose of the final activity?",
    "Why is the task useful for the students?",
    "What are the students expected to practise?",
)
INFERENCE_QUESTIONS = (
    "What can be inferred from the recording?",
    "Which idea is best supported by the audio?",
    "What does the conversation suggest?",
    "What is probably true about the activity?",
)
NEXT_ACTION_QUESTIONS = (
    "What will the listener do next?",
    "What is the next step after the recording?",
    "What action is planned at the end?",
    "What should the students do after listening?",
)
ATTITUDE_QUESTIONS = (
    "How does the main speaker feel about the plan?",
    "What is the speaker's attitude?",
    "Which feeling best describes the speaker?",
    "How does the speaker sound?",
)


def content_hash(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()


def word_count(text: str) -> int:
    return len(text.replace("\n", " ").split())


def clean_word(value: str) -> str:
    return value.strip() or "topic"


def pick_words(words: list[str], start: int, count: int) -> list[str]:
    if not words:
        words = ["learn", "plan", "share", "practice", "listen", "remember", "support", "change"]
    return [clean_word(words[(start + index) % len(words)]) for index in range(count)]


def rotate_options(correct: str, distractors: list[str], offset: int) -> list[dict[str, Any]]:
    unique: list[str] = []
    for item in [correct, *distractors]:
        if item and item not in unique:
            unique.append(item)
    while len(unique) < 4:
        unique.append(f"Not mentioned option {len(unique)}")
    correct_value = unique[0]
    rotated = unique[:4][offset % 4 :] + unique[:4][: offset % 4]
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


def pick_distractors(
    pool: list[str],
    count: int,
    level: str,
    subtype: str,
    variant: int,
    topic_slug: str,
) -> list[str]:
    seed_str = f"{topic_slug}:{level}:{subtype}:{variant}"
    ranked: list[tuple[str, str]] = []
    for item in pool:
        score = hashlib.sha256(f"{seed_str}|{item}".encode("utf-8")).hexdigest()
        ranked.append((score, item))
    ranked.sort(key=lambda x: x[0])
    return [item for _, item in ranked[:count]]


def build_passage(topic: dict[str, str], level: str, variant: int, words: list[str]) -> dict[str, Any]:
    topic_name = topic["name"]
    topic_lower = topic_name.lower()
    description = topic["description"].rstrip(".").lower()
    topic_seed = sum(ord(char) for char in topic["slug"]) + variant * 7 + DIFFICULTY_SCORE[level] * 13
    speaker_a, speaker_b = SPEAKER_PAIRS[topic_seed % len(SPEAKER_PAIRS)]
    time_phrase = TIMES[(topic_seed // 2) % len(TIMES)]
    place = PLACES[(topic_seed // 3) % len(PLACES)]
    task = TASKS[(topic_seed // 5) % len(TASKS)]
    question_offset = topic_seed % 4
    scenario_index = (variant - 1) % PASSAGES_PER_LEVEL_TOPIC
    terms = pick_words(words, (variant - 1) * 5, 10)
    key_word = terms[2]
    detail_word = terms[4]
    support_word = terms[6]

    if level == "A1":
        title = f"{topic_name}: A1 Listening Snapshot {variant}"
        formats = (
            "class reminder",
            "shop message",
            "library chat",
            "phone note",
            "club notice",
            "cafe plan",
        )
        transcripts = (
            (
                f"{speaker_a}: Hi, {speaker_b}. The {topic_lower} lesson is in the {place} at {time_phrase}.\n"
                f"{speaker_b}: Good. Do I need a book?\n"
                f"{speaker_a}: No. Bring a pen and write three words: {terms[0]}, {terms[1]}, and {key_word}.\n"
                f"{speaker_b}: OK. After the lesson, we make {task}."
            ),
            (
                f"{speaker_a}: This is a short message for {speaker_b}. Today we study {topic_lower} in the {place}.\n"
                f"The class starts {time_phrase}. Please listen for these words: {terms[0]}, {terms[1]}, and {key_word}.\n"
                f"After class, write one line for {task}."
            ),
            (
                f"{speaker_b}: Excuse me, {speaker_a}. Where is the {topic_lower} class?\n"
                f"{speaker_a}: It is in the {place}. It starts {time_phrase}.\n"
                f"{speaker_b}: What words do we need?\n"
                f"{speaker_a}: Listen for {terms[0]}, {terms[1]}, and {key_word}. Then make {task}."
            ),
            (
                f"{speaker_a}: Welcome, everyone. Our topic is {topic_lower}.\n"
                f"We meet in the {place} at {time_phrase}. Say the words {terms[0]}, {terms[1]}, and {key_word}.\n"
                f"{speaker_b}: Then we finish with {task}."
            ),
            (
                f"{speaker_a}: This is a quick phone note. The {topic_lower} group meets in the {place}.\n"
                f"Please come at {time_phrase}. Bring one notebook and listen for {terms[0]}, {terms[1]}, and {key_word}.\n"
                f"After that, we make {task} together."
            ),
            (
                f"{speaker_b}: I am at the student cafe. Is the {topic_lower} activity here?\n"
                f"{speaker_a}: No, it is in the {place}. It starts {time_phrase}.\n"
                f"{speaker_b}: Thanks. I will write {terms[0]}, {terms[1]}, and {key_word}, then make {task}."
            ),
        )
        transcript = transcripts[scenario_index]
        main_idea = f"a simple {formats[scenario_index]} about {topic_lower}"
        place_answer = f"in the {place}"
        time_answer = f"at {time_phrase}"
        purpose = f"to learn three words about {topic_lower}"
        next_action = f"make {task}"
        inference = f"{speaker_b} plans to join the lesson"
        attitude = "friendly and clear"
    elif level == "A2":
        title = f"{topic_name}: A2 Everyday Listening {variant}"
        formats = (
            "practice plan",
            "voice message",
            "class announcement",
            "customer call",
            "study advice",
            "schedule change",
        )
        transcripts = (
            (
                f"{speaker_a}: Are you coming to the {topic_lower} practice at the {place}?\n"
                f"{speaker_b}: Yes, but I may be five minutes late. The practice starts at {time_phrase}, right?\n"
                f"{speaker_a}: Yes. First we listen to a short example about {description}. Then we choose useful words, "
                f"like {terms[0]}, {terms[1]}, {key_word}, and {detail_word}.\n"
                f"{speaker_b}: What do we do at the end?\n"
                f"{speaker_a}: We work in pairs and prepare {task}. The teacher wants clear examples, not long answers."
            ),
            (
                f"{speaker_b}: I missed the message about {topic_lower}. What should I do?\n"
                f"{speaker_a}: Meet us at the {place} {time_phrase}. We will hear a short dialogue about {description}.\n"
                f"{speaker_b}: Should I write every word?\n"
                f"{speaker_a}: No, just note useful words such as {terms[0]}, {terms[1]}, {key_word}, and {detail_word}. Then we prepare {task}."
            ),
            (
                f"{speaker_a}: For the {topic_lower} activity, please sit with a partner in the {place}.\n"
                f"{speaker_b}: Is it today?\n"
                f"{speaker_a}: Yes, {time_phrase}. Listen once for the general idea, then again for words like {terms[0]}, {terms[1]}, {key_word}, and {detail_word}.\n"
                f"{speaker_b}: After that, we make {task}, correct?"
            ),
            (
                f"{speaker_b}: The teacher sent a voice note about {topic_lower}.\n"
                f"{speaker_a}: I heard it. The group meets at the {place} {time_phrase}. The note mentions {terms[0]}, {terms[1]}, {key_word}, and {detail_word}.\n"
                f"{speaker_b}: Good. We only need clear examples for {task}, not a long speech."
            ),
            (
                f"{speaker_a}: Welcome to the short {topic_lower} activity. Please meet at the {place} {time_phrase}.\n"
                f"We will hear an example about {description}. Do not copy every word. Listen for {terms[0]}, {terms[1]}, {key_word}, and {detail_word}.\n"
                f"At the end, each pair will prepare {task}."
            ),
            (
                f"{speaker_b}: I cannot find the room for the {topic_lower} task.\n"
                f"{speaker_a}: It changed to the {place}. The new time is {time_phrase}.\n"
                f"{speaker_b}: What should I listen for?\n"
                f"{speaker_a}: Listen for the problem, then note {terms[0]}, {key_word}, and {detail_word}. After that, prepare {task}."
            ),
        )
        transcript = transcripts[scenario_index]
        main_idea = f"students using a {formats[scenario_index]} for {topic_lower}"
        place_answer = f"at the {place}"
        time_answer = f"at {time_phrase}"
        purpose = "to prepare clear examples with a partner"
        next_action = f"prepare {task}"
        inference = f"{speaker_b} may arrive slightly late"
        attitude = "practical and helpful"
    elif level == "B1":
        title = f"{topic_name}: B1 Listening Task {variant}"
        formats = (
            "planning meeting",
            "phone call",
            "workshop briefing",
            "short interview",
            "project update",
            "problem-solving chat",
        )
        transcripts = (
            (
                f"{speaker_a}: Before the {topic_lower} session at the {place}, we need to decide how to organise the listening task.\n"
                f"{speaker_b}: The session begins {time_phrase}, so we have enough time to prepare. I think we should play the recording once for the main idea and once for details.\n"
                f"{speaker_a}: Good idea. The recording includes examples of {terms[0]}, {terms[1]}, {key_word}, and {detail_word}. Some students may know the words, but they still need to notice why the speaker uses them.\n"
                f"{speaker_b}: Then our final activity can be {task}. Each group should support its answer with something they heard, not just a guess.\n"
                f"{speaker_a}: Exactly. If they disagree, they should replay the key sentence and check the evidence."
            ),
            (
                f"{speaker_b}: I listened to the {topic_lower} recording twice. The speaker gave examples of {terms[0]}, {terms[1]}, {key_word}, and {detail_word}, but the order was not obvious.\n"
                f"{speaker_a}: That is why we meet at the {place} {time_phrase}. We can compare notes and decide which detail supports the main idea.\n"
                f"{speaker_b}: Should students write full sentences?\n"
                f"{speaker_a}: Only for the final {task}. During listening, they should mark evidence and avoid guessing."
            ),
            (
                f"{speaker_a}: The {topic_lower} audio starts with a simple example, then the speaker changes direction.\n"
                f"{speaker_b}: So students need to listen for contrast, not just vocabulary.\n"
                f"{speaker_a}: Right. At the {place} {time_phrase}, we will ask them to track words like {terms[0]}, {terms[1]}, {key_word}, and {detail_word}.\n"
                f"{speaker_b}: Then each group prepares {task} and explains which sentence helped them most."
            ),
            (
                f"{speaker_b}: Our group is using a short interview about {topic_lower}. It will be played in the {place} {time_phrase}.\n"
                f"{speaker_a}: The interview includes {terms[0]}, {terms[1]}, {key_word}, and {detail_word}. Students should decide what the speaker believes and what is only background information.\n"
                f"{speaker_b}: Good. The final {task} should show evidence from the recording."
            ),
            (
                f"{speaker_a}: I checked the first version of the {topic_lower} audio. It is clear, but the middle section is easy to misunderstand.\n"
                f"{speaker_b}: Is that the part about {key_word} and {detail_word}?\n"
                f"{speaker_a}: Yes. At the {place} {time_phrase}, we should ask students to note the speaker's reason, not only the examples {terms[0]} and {terms[1]}.\n"
                f"{speaker_b}: Then they can prepare {task} and explain which detail helped them decide."
            ),
            (
                f"{speaker_b}: The group had trouble with yesterday's {topic_lower} recording.\n"
                f"{speaker_a}: Then we will slow the task down at the {place} {time_phrase}. First, students listen for the main point. Next, they compare details about {key_word}, {detail_word}, and {support_word}.\n"
                f"{speaker_b}: After the second listening, they prepare {task}. That should reduce guessing."
            ),
        )
        transcript = transcripts[scenario_index]
        main_idea = f"people using a {formats[scenario_index]} to plan {topic_lower} listening"
        place_answer = f"at the {place}"
        time_answer = f"{time_phrase}"
        purpose = "to make students support answers with evidence from the recording"
        next_action = f"prepare {task}"
        inference = "the speakers value careful listening over guessing"
        attitude = "careful but positive"
    else:
        title = f"{topic_name}: B2 Listening Analysis {variant}"
        formats = (
            "podcast discussion",
            "seminar extract",
            "review panel",
            "workplace briefing",
            "research interview",
            "public talk",
        )
        transcripts = (
            (
                f"{speaker_a}: Today's seminar on {topic_lower} uses a short recorded talk rather than a written text. The talk begins with a familiar example of {terms[0]} and {terms[1]}, but its main point is more subtle.\n"
                f"{speaker_b}: Is that why the speaker contrasts {key_word} with {detail_word} in the second part?\n"
                f"{speaker_a}: Exactly. The contrast helps listeners understand that {description} can depend on context. A solution may sound practical in one situation, yet it may create new problems in another.\n"
                f"{speaker_b}: So when the session starts {time_phrase} at the {place}, students should listen for changes in tone, not only for facts.\n"
                f"{speaker_a}: Yes. For the final task, they will prepare {task}. They must identify the speaker's purpose, separate stated information from implied claims, and explain which detail best supports their answer."
            ),
            (
                f"{speaker_b}: The podcast about {topic_lower} sounds straightforward at first, but the speaker is actually challenging an assumption.\n"
                f"{speaker_a}: You mean the part where {key_word} is compared with {detail_word}?\n"
                f"{speaker_b}: Yes. The speaker also mentions {terms[0]} and {terms[1]} to show that {description} is shaped by audience and resources.\n"
                f"{speaker_a}: At the {place} {time_phrase}, students should identify the shift in argument before they prepare {task}."
            ),
            (
                f"{speaker_a}: I chose this {topic_lower} recording because the speaker does not give a simple yes-or-no answer.\n"
                f"{speaker_b}: The strongest clue is the contrast between {key_word} and {detail_word}. It changes how we understand {terms[0]} and {terms[1]}.\n"
                f"{speaker_a}: Exactly. During the session at the {place} {time_phrase}, students need to separate evidence from opinion.\n"
                f"{speaker_b}: Their final {task} should explain the speaker's purpose and the limitation of the main claim."
            ),
            (
                f"{speaker_b}: The audio lecture on {topic_lower} begins with {terms[0]} and {terms[1]}, then moves toward a problem involving {key_word} and {detail_word}.\n"
                f"{speaker_a}: That structure matters. The speaker's tone becomes more cautious after the first example.\n"
                f"{speaker_b}: So in the {place} {time_phrase}, students should listen for signposting language and implied claims.\n"
                f"{speaker_a}: Yes, and their final {task} must be based on evidence, not a general impression."
            ),
            (
                f"{speaker_a}: The panel on {topic_lower} sounds balanced at first, but one speaker is clearly more cautious than the others.\n"
                f"{speaker_b}: Because of the example involving {key_word}?\n"
                f"{speaker_a}: Partly. The stronger clue is the way {detail_word} is linked to {support_word}. At the {place} {time_phrase}, students should notice how the speaker qualifies the claim.\n"
                f"{speaker_b}: Then their {task} should compare the stated reason with the implied concern."
            ),
            (
                f"{speaker_b}: In this interview about {topic_lower}, the guest avoids a simple conclusion.\n"
                f"{speaker_a}: Right. The guest mentions {terms[0]} and {terms[1]} as obvious examples, then shifts to a less certain point about {key_word} and {detail_word}.\n"
                f"{speaker_b}: That shift is important. At the {place} {time_phrase}, listeners should identify the speaker's attitude before preparing {task}.\n"
                f"{speaker_a}: Exactly. The answer should be based on tone, contrast, and evidence."
            ),
        )
        transcript = transcripts[scenario_index]
        main_idea = f"how listeners can interpret a {formats[scenario_index]} about {topic_lower}"
        place_answer = f"at the {place}"
        time_answer = f"{time_phrase}"
        purpose = "to identify purpose, implied claims, and supporting details"
        next_action = f"prepare {task}"
        inference = "the recording requires attention to tone and contrast"
        attitude = "cautious and analytical"

    questions = [
        question(
            "main_idea",
            MAIN_IDEA_QUESTIONS[question_offset],
            main_idea,
            pick_distractors([
                "a weather report",
                "a sports result",
                "a shopping discount",
                "a train timetable",
                "a doctor's advice",
                "a restaurant review",
            ], 3, level, "main_idea", variant, topic["slug"]),
            "The speakers focus on a listening or study activity connected with the topic.",
            variant,
        ),
        question(
            "detail_place",
            PLACE_QUESTIONS[(question_offset + 1) % 4],
            place_answer,
            pick_distractors([
                "at a train station",
                "in a restaurant",
                "inside a museum",
                "at a library",
                "in a shopping mall",
                "at the airport",
            ], 3, level, "detail_place", variant, topic["slug"]),
            "The place is stated directly in the recording.",
            variant + 1,
        ),
        question(
            "detail_time",
            TIME_QUESTIONS[(question_offset + 2) % 4],
            time_answer,
            pick_distractors([
                "at midnight",
                "next summer",
                "before sunrise",
                "on Monday morning",
                "at lunch time",
                "late in the evening",
            ], 3, level, "detail_time", variant, topic["slug"]),
            "The time expression is mentioned in the conversation.",
            variant + 2,
        ),
        question(
            "specific_word",
            WORD_QUESTIONS[(question_offset + 3) % 4],
            key_word,
            pick_distractors([
                f"{key_word}ing",
                "unrelated",
                "yesterday",
                "tomorrow",
                "something",
                "always",
            ], 3, level, "specific_word", variant, topic["slug"]),
            f"The word '{key_word}' is heard in the recording.",
            variant + 3,
        ),
        question(
            "purpose",
            PURPOSE_QUESTIONS[question_offset],
            purpose,
            pick_distractors([
                "to avoid listening",
                "to copy a finished answer",
                "to make the lesson shorter",
                "to skip the final test",
                "to ignore the speakers",
                "to save energy",
            ], 3, level, "purpose", variant, topic["slug"]),
            "The final task is connected with using what students hear.",
            variant,
        ),
        question(
            "next_action",
            NEXT_ACTION_QUESTIONS[(question_offset + 2) % 4],
            next_action,
            pick_distractors([
                "cancel the meeting",
                "buy a ticket",
                "ignore the audio",
                "write a new email",
                "call a friend",
                "go home immediately",
            ], 3, level, "next_action", variant, topic["slug"]),
            "The speakers describe the action planned after listening.",
            variant + 2,
        ),
        question(
            "attitude" if level == "B2" else "inference",
            ATTITUDE_QUESTIONS[(question_offset + 1) % 4] if level == "B2" else INFERENCE_QUESTIONS[(question_offset + 1) % 4],
            attitude if level == "B2" else inference,
            pick_distractors(
                [
                    "angry and confused",
                    "bored and careless",
                    "certain that no evidence is needed",
                    "very tired and unhappy",
                    "disinterested",
                    "worried about the cost",
                ],
                3,
                level,
                "attitude",
                variant,
                topic["slug"],
            ) if level == "B2" else pick_distractors(
                [
                    "the activity has been cancelled",
                    "the speakers dislike the lesson",
                    "no one needs to listen carefully",
                    "the task is too simple",
                    "students should guess",
                    "the teacher is late",
                ],
                3,
                level,
                "inference",
                variant,
                topic["slug"],
            ),
            "This follows from the speaker's tone and comments." if level == "B2" else "This follows from the speakers' plans and comments.",
            variant + 1,
        ),
    ]

    return {
        "title": title,
        "content": transcript,
        "word_count": word_count(transcript),
        "questions": questions,
    }


def backup_existing(cur: Any) -> Path:
    backup_dir = Path(__file__).resolve().parent / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    backup_path = backup_dir / f"listening_quiz_bank_backup_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.json"
    payload: dict[str, Any] = {"created_at": datetime.now(UTC).isoformat(), "tables": {}}
    for table in ("reading_passages", "quiz_bank_questions", "quiz_bank_options"):
        if table == "reading_passages":
            cur.execute("select * from reading_passages where metadata->>'source' = %s", (SOURCE,))
        elif table == "quiz_bank_questions":
            cur.execute("select * from quiz_bank_questions where skill = 'listening'")
        else:
            cur.execute(
                """
                select o.*
                from quiz_bank_options o
                join quiz_bank_questions q on q.id = o.question_id
                where q.skill = 'listening'
                """
            )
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


def clean_listening_data(cur: Any) -> dict[str, int]:
    cur.execute(
        """
        update quiz_session_questions
        set bank_question_id = null,
            passage_id = null,
            skill = null,
            interaction_type = null,
            subtype = null
        where skill = 'listening'
           or bank_question_id in (select id from quiz_bank_questions where skill = 'listening')
        """
    )
    detached_sessions = cur.rowcount

    cur.execute(
        """
        delete from quiz_bank_options o
        using quiz_bank_questions q
        where o.question_id = q.id
          and q.skill = 'listening'
        """
    )
    deleted_options = cur.rowcount

    cur.execute("delete from quiz_bank_questions where skill = 'listening'")
    deleted_questions = cur.rowcount

    cur.execute("delete from reading_passages where metadata->>'source' = %s", (SOURCE,))
    deleted_passages = cur.rowcount

    return {
        "detached_session_questions": detached_sessions,
        "deleted_listening_options": deleted_options,
        "deleted_listening_questions": deleted_questions,
        "deleted_listening_passages": deleted_passages,
        "deleted_orphan_options": 0,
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
                                "sourceReferences": SOURCE_REFERENCES,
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
                            "Listen to the recording and choose the best answer.",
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
          %s::uuid, %s::uuid, %s::uuid, %s, 'listening', 'multiple_choice', %s,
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
        left join quiz_bank_questions q on q.passage_id = rp.id and q.skill = 'listening'
        where rp.metadata->>'source' = %s
        group by t.slug, rp.cefr_level
        order by t.slug, rp.cefr_level
        """,
        (SOURCE,),
    )
    return [dict(row) for row in cur.fetchall()]


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed generated CEFR listening passages and quiz questions.")
    parser.add_argument("--dry-run", action="store_true", help="Generate counts but do not write to the database.")
    args = parser.parse_args()

    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15, prepare_threshold=None) as conn:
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
            print(f"backup={backup_path}")
            print("cleanup=" + json.dumps(clean_listening_data(cur), ensure_ascii=False, default=str))
            print("inserted=" + json.dumps(insert_dataset(cur, topics, vocab), ensure_ascii=False, default=str))
            counts = verify_counts(cur)
            conn.commit()

    print("coverage_rows=" + str(len(counts)))
    missing = [
        row for row in counts
        if int(row["passages"]) < PASSAGES_PER_LEVEL_TOPIC
        or int(row["questions"]) < PASSAGES_PER_LEVEL_TOPIC * QUESTIONS_PER_PASSAGE
    ]
    if missing:
        print("coverage_missing=" + json.dumps(missing, ensure_ascii=False, default=str))
        raise RuntimeError("Listening coverage check failed")
    print("coverage_ok=true")


if __name__ == "__main__":
    main()
