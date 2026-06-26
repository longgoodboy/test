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


LEVELS = ("A1", "A2", "B1", "B2")
PASSAGES_PER_LEVEL_TOPIC = 4
QUESTIONS_PER_PASSAGE = 8
SOURCE = "generated-reading-v1"
DIFFICULTY_SCORE = {"A1": 1, "A2": 2, "B1": 3, "B2": 4}

PEOPLE = ("Mina", "Leo", "Sara", "Tom")
DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday")
PLACES = ("classroom", "club room", "library", "community center")
RESULTS = ("a short note", "a simple chart", "a class poster", "a shared checklist")

SOURCE_REFERENCES = {
    "graded_reading_formats": [
        "https://learnenglish.britishcouncil.org/free-resources/reading/a1",
        "https://learnenglish.britishcouncil.org/free-resources/reading/a2",
        "https://learnenglish.britishcouncil.org/free-resources/reading/b1",
        "https://learnenglish.britishcouncil.org/free-resources/reading/b2",
    ],
    "general_background": [
        "https://simple.wikipedia.org/wiki/Family",
        "https://simple.wikipedia.org/wiki/Food",
        "https://simple.wikipedia.org/wiki/Weather",
        "https://simple.wikipedia.org/wiki/Science",
    ],
}

TOPIC_PROFILES: dict[str, dict[str, str]] = {
    "family": {
        "setting": "a family photo wall",
        "notice": "a birthday plan for Grandma",
        "real_task": "update a simple family tree",
        "problem": "two cousins use different surnames on a school form",
        "public_issue": "how families share care across generations",
    },
    "school": {
        "setting": "a summer school noticeboard",
        "notice": "a new study timetable",
        "real_task": "check the library rules before class",
        "problem": "students choose between group work and quiet study",
        "public_issue": "how schools balance exams with practical skills",
    },
    "food-and-drinks": {
        "setting": "a small cafe menu",
        "notice": "a lunch special on the counter",
        "real_task": "compare two meals before ordering",
        "problem": "a cafe changes its menu to reduce food waste",
        "public_issue": "how restaurants offer healthy food without raising prices",
    },
    "animals": {
        "setting": "a zoo information board",
        "notice": "a pet care reminder",
        "real_task": "record what an animal eats and when it sleeps",
        "problem": "a park asks visitors not to feed wild animals",
        "public_issue": "how communities protect habitats while welcoming visitors",
    },
    "daily-routines": {
        "setting": "a phone reminder screen",
        "notice": "a morning checklist",
        "real_task": "move one task to the evening",
        "problem": "a busy student tests a calmer daily schedule",
        "public_issue": "how routines affect focus, rest, and long-term habits",
    },
    "clothes": {
        "setting": "a shop changing-room sign",
        "notice": "a school clothes sale",
        "real_task": "check the size label before paying",
        "problem": "a club chooses clothing for an outdoor event",
        "public_issue": "how shoppers compare price, comfort, and sustainable materials",
    },
    "weather": {
        "setting": "a weekly weather board",
        "notice": "a rain warning at the park gate",
        "real_task": "choose what to carry before leaving home",
        "problem": "an outdoor class changes plans after a forecast update",
        "public_issue": "why local forecasts matter for schools, farms, and transport",
    },
    "transportation": {
        "setting": "a station departure screen",
        "notice": "a bus stop message",
        "real_task": "check the platform before buying a ticket",
        "problem": "commuters compare a bus route with a bike lane",
        "public_issue": "how cities reduce congestion while keeping journeys affordable",
    },
    "house-and-furniture": {
        "setting": "a room rental advert",
        "notice": "a furniture delivery note",
        "real_task": "measure a table before moving it",
        "problem": "a family rearranges a small apartment for study space",
        "public_issue": "how housing design affects comfort, energy use, and privacy",
    },
    "hobbies": {
        "setting": "a weekend club poster",
        "notice": "a short message about practice time",
        "real_task": "choose what to bring to a club meeting",
        "problem": "a beginner decides whether to practise alone or join a group",
        "public_issue": "why hobbies can support confidence, creativity, and social connection",
    },
    "travel": {
        "setting": "a hostel information card",
        "notice": "a walking tour message",
        "real_task": "check a map before visiting a museum",
        "problem": "tourists compare a famous site with a quieter local route",
        "public_issue": "how travel can help local businesses without overcrowding places",
    },
    "health": {
        "setting": "a clinic appointment card",
        "notice": "a water and rest reminder",
        "real_task": "write down symptoms before seeing a doctor",
        "problem": "a sports club changes training after several students feel tired",
        "public_issue": "how small daily choices can support public health",
    },
    "technology": {
        "setting": "a phone setup screen",
        "notice": "a password safety message",
        "real_task": "update an app before joining a video call",
        "problem": "a class discusses whether a new app should collect less data",
        "public_issue": "how digital tools can be useful while protecting privacy",
    },
    "environment": {
        "setting": "a park clean-up poster",
        "notice": "a recycling note near the bins",
        "real_task": "sort plastic and paper after lunch",
        "problem": "a school garden saves water during a dry week",
        "public_issue": "how local action connects with wider environmental change",
    },
    "education": {
        "setting": "an online course page",
        "notice": "a study group invitation",
        "real_task": "choose one skill to practise first",
        "problem": "learners compare quick answers with deeper feedback",
        "public_issue": "how education systems measure progress without narrowing learning",
    },
    "jobs-and-careers": {
        "setting": "a job advert board",
        "notice": "an interview reminder",
        "real_task": "check the meeting time before sending a CV",
        "problem": "a new worker learns how to ask for feedback",
        "public_issue": "how careers change when people need both technical and social skills",
    },
    "culture": {
        "setting": "a festival programme",
        "notice": "a museum opening message",
        "real_task": "choose one event to visit with a friend",
        "problem": "a class compares a local custom with a visitor's first impression",
        "public_issue": "how communities preserve traditions while welcoming new ideas",
    },
    "science": {
        "setting": "a small experiment card",
        "notice": "a lab safety reminder",
        "real_task": "measure the result and write it in a table",
        "problem": "students compare an observation with their first prediction",
        "public_issue": "how evidence helps people judge scientific claims",
    },
}

DEFAULT_TOPIC_PROFILE = {
    "setting": "a class information board",
    "notice": "a short class message",
    "real_task": "check one useful example",
    "problem": "students compare two everyday choices",
    "public_issue": "how people use clear evidence to make better decisions",
}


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


READING_TEMPLATES: dict[str, dict[str, list[tuple[str, str]]]] = {
    "A1": {
        "main_idea": [
            ("What is the passage mainly about?", "The passage focuses on the stated situation and topic."),
            ("What is the main topic of this short text?", "The text is written to introduce this main topic."),
            ("What is the primary focus of the message?", "The message primarily discusses this central idea."),
            ("Which of these best describes the main idea?", "The text spends most of its content on this main point.")
        ],
        "vocabulary_scan": [
            ("Which word is mentioned in the passage?", "The word '{focus_word}' appears directly in the passage."),
            ("Which word can you find in the text?", "The word '{focus_word}' is directly written in the text."),
            ("Which word is used in this passage?", "The word '{focus_word}' is explicitly mentioned in the text."),
            ("Which of these words is in the passage?", "You can read the word '{focus_word}' in the text.")
        ],
        "inference": [
            ("What is probably true about the situation?", "This follows from the simple facts described in the text."),
            ("What can we guess from the short text?", "We can conclude this based on what the characters do."),
            ("Based on the message, what is likely true?", "The message implies this outcome or situation."),
            ("What does the writer suggest about the task?", "This idea is supported by the characters' actions.")
        ],
        "reference": [
            ("What does '{reference_phrase}' refer to in the passage?", "The phrase '{reference_phrase}' points back to information in the same passage."),
            ("What does the word '{reference_phrase}' mean here?", "In context, the word '{reference_phrase}' refers to this object or group."),
            ("In the text, '{reference_phrase}' refers to:", "The reference '{reference_phrase}' links back to this element in the text."),
            ("What does '{reference_phrase}' mean in this sentence?", "The term '{reference_phrase}' refers back to this idea or item.")
        ],
        "supported_statement": [
            ("Which statement is best supported by the passage?", "This statement is explicitly supported by the passage."),
            ("Which of the following is true according to the text?", "The passage contains direct evidence for this statement."),
            ("Based on the text, which sentence is correct?", "This fact is clearly stated in the passage."),
            ("Which of these claims is true about the text?", "The text has details that support this claim.")
        ]
    },
    "A2": {
        "main_idea": [
            ("What is the passage mainly about?", "The passage focuses on the stated situation and topic."),
            ("What is the main theme of this passage?", "The passage is organized around explaining this theme."),
            ("What is the primary focus of the text?", "The text primarily details this main topic."),
            ("Which option best summarizes the text?", "The text is written to convey this main summary.")
        ],
        "vocabulary_scan": [
            ("Which word is mentioned in the passage?", "The word '{focus_word}' appears directly in the passage."),
            ("Which word is explicitly used in the text?", "The text includes the word '{focus_word}' directly."),
            ("Which word from the text can be found here?", "The word '{focus_word}' is stated in the passage."),
            ("Which word is part of the vocabulary here?", "The word '{focus_word}' is used in the context.")
        ],
        "inference": [
            ("What can be inferred from the passage?", "This answer follows from the actions and aims described in the passage."),
            ("What does the passage suggest about the topic?", "The details in the text suggest this conclusion."),
            ("Which of these can be concluded from the text?", "The passage provides evidence for this conclusion."),
            ("What is implied about the character or task?", "The writer implies this based on the situation.")
        ],
        "reference": [
            ("What does '{reference_phrase}' refer to in the passage?", "The phrase '{reference_phrase}' points back to information in the same passage."),
            ("What does the word '{reference_phrase}' represent?", "The reference '{reference_phrase}' refers back to this element."),
            ("In this passage, '{reference_phrase}' refers to:", "The term '{reference_phrase}' is used to refer back to this context."),
            ("What does the writer mean by '{reference_phrase}'?", "The writer uses '{reference_phrase}' to mean this.")
        ],
        "supported_statement": [
            ("Which statement is best supported by the passage?", "This statement is explicitly supported by the passage."),
            ("Which of the following is true based on the text?", "The text explicitly states this fact."),
            ("Which claim is supported by details in the text?", "The details in the text directly support this claim."),
            ("According to the text, which statement is correct?", "This statement matches the evidence in the passage.")
        ]
    },
    "B1": {
        "main_idea": [
            ("What is the passage mainly about?", "The passage focuses on the stated situation and topic."),
            ("What is the main idea of this report?", "The report focuses on presenting this main idea."),
            ("What is the primary topic of the text?", "The text is written to analyze this primary topic."),
            ("Which of the following is the main focus?", "The author spends the most detail discussing this main focus.")
        ],
        "vocabulary_scan": [
            ("Which word is mentioned in the passage?", "The word '{focus_word}' appears directly in the passage."),
            ("Which word can be found in the passage?", "The word '{focus_word}' is directly mentioned in the text."),
            ("Which word is used by the writer in the text?", "The writer explicitly uses the word '{focus_word}' in the passage."),
            ("Which word from the options is present in the text?", "The text contains the word '{focus_word}' directly.")
        ],
        "inference": [
            ("What can be inferred from the passage?", "This answer follows from the actions and aims described in the passage."),
            ("What does the author suggest in this text?", "The author suggests this based on the evidence presented."),
            ("Which conclusion is supported by the passage?", "The facts and details lead to this logical conclusion."),
            ("What is implied by the author in the text?", "The author implies this about the situation.")
        ],
        "reference": [
            ("What does '{reference_phrase}' refer to in the passage?", "The phrase '{reference_phrase}' points back to information in the same passage."),
            ("What does the phrase '{reference_phrase}' represent?", "In context, the phrase '{reference_phrase}' refers to this point."),
            ("In the text, '{reference_phrase}' refers to:", "The term '{reference_phrase}' refers back to this element."),
            ("What is the referent of '{reference_phrase}' in the text?", "The referent of '{reference_phrase}' is this idea or item.")
        ],
        "supported_statement": [
            ("Which statement is best supported by the passage?", "This statement is explicitly supported by the passage."),
            ("Which of the following is true according to the passage?", "The text provides clear support for this statement."),
            ("Which of these statements is correct based on the text?", "The passage contains evidence that supports this statement."),
            ("Which claim is backed by the details in the text?", "The details in the text directly back this claim.")
        ]
    },
    "B2": {
        "main_idea": [
            ("What is the passage mainly about?", "The passage focuses on the stated situation and topic."),
            ("What is the primary concern of the passage?", "The passage is primarily concerned with this topic."),
            ("Which of the following best describes the main thesis?", "The thesis of the text is built around this central theme."),
            ("What is the main focus of this analysis?", "The analysis is focused on this core topic.")
        ],
        "vocabulary_scan": [
            ("Which word is mentioned in the passage?", "The word '{focus_word}' appears directly in the passage."),
            ("Which of these words is explicitly mentioned?", "The text contains the word '{focus_word}' directly."),
            ("Which word is used in the author's analysis?", "The author uses the word '{focus_word}' in the text."),
            ("Which word from the choices is present in the text?", "The text explicitly contains the word '{focus_word}'.")
        ],
        "inference": [
            ("What can be inferred from the passage?", "This answer follows from the actions and aims described in the passage."),
            ("What is implied by the discussion in the text?", "The arguments in the text imply this conclusion."),
            ("What does the passage suggest about the issue?", "The passage suggests this based on the analysis of evidence."),
            ("Which of the following is a reasonable inference?", "This inference is supported by the author's reasoning.")
        ],
        "reference": [
            ("What does '{reference_phrase}' refer to in the passage?", "The phrase '{reference_phrase}' points back to information in the same passage."),
            ("In the passage, '{reference_phrase}' refers to:", "The phrase '{reference_phrase}' refers back to this concept in context."),
            ("What is the phrase '{reference_phrase}' used to refer to?", "The phrase '{reference_phrase}' is used to refer back to this element."),
            ("What does the author refer to by '{reference_phrase}'?", "The term '{reference_phrase}' points to this in the text.")
        ],
        "supported_statement": [
            ("Which statement is best supported by the passage?", "This statement is explicitly supported by the passage."),
            ("Which of the following is true according to the passage?", "The text provides clear evidence to support this statement."),
            ("Which claim is best supported by the details in the text?", "The details in the text directly support this claim."),
            ("Based on the text, which statement is correct?", "This statement is supported by the facts in the passage.")
        ]
    }
}


def pick_template(
    templates: dict[str, Any],
    level: str,
    subtype: str,
    variant: int,
    topic_slug: str,
    **kwargs: Any,
) -> tuple[str, str, str]:
    level_templates = templates.get(level, {})
    subtype_templates = level_templates.get(subtype, [])

    if not subtype_templates:
        for fallback_level in ("A1", "A2", "B1", "B2"):
            subtype_templates = templates.get(fallback_level, {}).get(subtype, [])
            if subtype_templates:
                break

    if not subtype_templates:
        raise RuntimeError(f"Missing reading templates for level={level} subtype={subtype}")

    seed_str = f"{topic_slug}:{level}:{subtype}:{variant}"
    ranked_templates: list[tuple[str, tuple[str, str]]] = []
    for index, template in enumerate(subtype_templates, start=1):
        q_text_raw, q_expl_raw = template
        template_key = f"{subtype}:{level}:{index}:{q_text_raw}:{q_expl_raw}"
        score = hashlib.sha256(f"{seed_str}|{template_key}".encode("utf-8")).hexdigest()
        ranked_templates.append((score, template))
    _, (q_text, q_expl) = max(ranked_templates, key=lambda item: item[0])

    template_hash = hashlib.sha1(f"{subtype}|{level}|{q_text}|{q_expl}".encode("utf-8")).hexdigest()[:10]
    template_id = f"{subtype}_{level.lower()}_{template_hash}"

    try:
        q_text = q_text.format(**kwargs)
    except KeyError:
        pass
    try:
        q_expl = q_expl.format(**kwargs)
    except KeyError:
        pass

    return template_id, q_text, q_expl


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


def question(
    subtype: str,
    text: str,
    correct: str,
    distractors: list[str],
    explanation: str,
    offset: int,
    template_id: str | None = None,
) -> dict[str, Any]:
    res = {
        "subtype": subtype,
        "question_text": text,
        "correct": correct,
        "explanation": explanation,
        "options": rotate_options(correct, distractors, offset),
    }
    if template_id:
        res["template_id"] = template_id
    return res


def pick_words(words: list[str], start: int, count: int) -> list[str]:
    if not words:
        words = ["learn", "plan", "share", "practice", "change", "support"]
    return [clean_word(words[(start + index) % len(words)]) for index in range(count)]


def build_passage(topic: dict[str, str], level: str, variant: int, words: list[str]) -> dict[str, Any]:
    topic_name = topic["name"]
    topic_lower = topic_name.lower()
    description = topic["description"].rstrip(".")
    topic_slug = topic.get("slug", "")
    profile = TOPIC_PROFILES.get(topic_slug, DEFAULT_TOPIC_PROFILE)
    person = PEOPLE[variant - 1]
    day = DAYS[variant - 1]
    place = PLACES[variant - 1]
    result = RESULTS[variant - 1]
    terms = pick_words(words, (variant - 1) * 3, 8)
    focus_word = terms[3]
    contrast_word = terms[4]
    time_phrase = ("9:00", "12:30", "3:30", "6:00")[variant - 1]
    setting = profile["setting"]
    notice = profile["notice"]
    real_task = profile["real_task"]
    problem = profile["problem"]
    public_issue = profile["public_issue"]

    facts: dict[str, Any]

    if level == "A1":
        a1_variants = [
            {
                "title": f"{topic_name}: A Text Message {variant}",
                "content": (
                    f"Text message from {person}: Please meet me at {setting} on {day}. "
                    f"Bring three word cards: {terms[0]}, {terms[1]}, and {terms[2]}. "
                    f"We will {real_task}. The task starts at {time_phrase}. "
                    f"After the task, we can make {result}."
                ),
                "main_idea": f"a short message about a {topic_lower} task",
                "detail_question": f"Where should the reader meet {person}?",
                "detail_answer": f"at {setting}",
                "action_question": "What should the reader bring?",
                "action_answer": f"three word cards: {terms[0]}, {terms[1]}, and {terms[2]}",
                "purpose_question": "Why do they meet?",
                "purpose_answer": f"to {real_task}",
                "reference_phrase": "The task",
                "reference_answer": f"the {topic_lower} activity in the message",
                "supported_statement": f"The task starts at {time_phrase}.",
            },
            {
                "title": f"{topic_name}: A Notice {variant}",
                "content": (
                    f"Notice: {notice} is on {day} in the {place}. "
                    f"Students write one sentence with {terms[0]} or {terms[1]}. "
                    f"{person} puts {terms[2]} on the board. The notice says the class will make {result}. "
                    f"Please come at {time_phrase}."
                ),
                "main_idea": f"a notice about a {topic_lower} class activity",
                "detail_question": "Where is the activity?",
                "detail_answer": f"in the {place}",
                "action_question": f"What does {person} put on the board?",
                "action_answer": terms[2],
                "purpose_question": "What will the class make?",
                "purpose_answer": result,
                "reference_phrase": "The notice",
                "reference_answer": "the short written information for students",
                "supported_statement": f"Students write one sentence with {terms[0]} or {terms[1]}.",
            },
            {
                "title": f"{topic_name}: A Simple Timetable {variant}",
                "content": (
                    f"{topic_name} mini timetable: On {day}, the first activity is reading in the {place}. "
                    f"The second activity is saying the words {terms[0]}, {terms[1]}, and {terms[2]}. "
                    f"At {time_phrase}, {person} checks {setting}. "
                    f"The last activity is making {result}."
                ),
                "main_idea": f"a simple timetable for {topic_lower} practice",
                "detail_question": "What is the first activity?",
                "detail_answer": f"reading in the {place}",
                "action_question": f"What does {person} check?",
                "action_answer": setting,
                "purpose_question": "What is the last activity?",
                "purpose_answer": f"making {result}",
                "reference_phrase": "The second activity",
                "reference_answer": f"saying the words {terms[0]}, {terms[1]}, and {terms[2]}",
                "supported_statement": f"At {time_phrase}, {person} checks {setting}.",
            },
            {
                "title": f"{topic_name}: A Diary Note {variant}",
                "content": (
                    f"{person}'s diary: Today is {day}. I am in the {place}. "
                    f"I read a small card about {topic_lower}. The card has three words: {terms[0]}, {terms[1]}, and {terms[2]}. "
                    f"I draw one picture and then {real_task}. "
                    f"At the end, I show {result} to my teacher."
                ),
                "main_idea": f"a diary note about learning {topic_lower}",
                "detail_question": "Where is the writer?",
                "detail_answer": f"in the {place}",
                "action_question": "What does the writer read?",
                "action_answer": f"a small card about {topic_lower}",
                "purpose_question": "What does the writer show to the teacher?",
                "purpose_answer": result,
                "reference_phrase": "The card",
                "reference_answer": f"the small card about {topic_lower}",
                "supported_statement": f"The card has three words: {terms[0]}, {terms[1]}, and {terms[2]}.",
            },
        ]
        facts = a1_variants[variant - 1]
        content = facts["content"]
        title = facts["title"]
        key_detail = facts["supported_statement"]
        inference = f"{person} is practising simple words about {topic_lower}."
    elif level == "A2":
        a2_variants = [
            {
                "title": f"{topic_name}: An Email Plan {variant}",
                "content": (
                    f"Subject: {topic_name} practice\n\n"
                    f"Hi team,\nOn {day}, we will meet in the {place} to work on {description.lower()}. "
                    f"First, read the short email about {notice}. Then choose one useful example with {terms[0]} or {terms[1]}. "
                    f"{person} will {real_task} and explain the example to a partner. "
                    f"We will finish by making {result}, so please arrive at {time_phrase}.\n\nThanks!"
                ),
                "main_idea": f"an email planning a {topic_lower} practice activity",
                "detail_question": "Where will the team meet?",
                "detail_answer": f"in the {place}",
                "action_question": f"What will {person} do?",
                "action_answer": real_task,
                "purpose_question": "Why should students arrive on time?",
                "purpose_answer": f"because they will finish by making {result}",
                "reference_phrase": "the example",
                "reference_answer": f"one useful example with {terms[0]} or {terms[1]}",
                "supported_statement": f"The team will read a short email about {notice}.",
            },
            {
                "title": f"{topic_name}: A Short Review {variant}",
                "content": (
                    f"{person} writes a short review after visiting {setting}. "
                    f"The review says the information was clear because it used everyday words like {terms[0]}, {terms[1]}, and {focus_word}. "
                    f"One part was useful: it showed how to {real_task}. "
                    f"The only problem was time; the group had just ten minutes before {time_phrase}. "
                    f"{person} gives the activity four stars and recommends it to beginners."
                ),
                "main_idea": f"a review of a useful {topic_lower} activity",
                "detail_question": "How many stars does the activity get?",
                "detail_answer": "four stars",
                "action_question": "What useful action did the activity show?",
                "action_answer": f"how to {real_task}",
                "purpose_question": "Why was the information clear?",
                "purpose_answer": f"because it used everyday words like {terms[0]}, {terms[1]}, and {focus_word}",
                "reference_phrase": "it",
                "reference_answer": "the information in the review",
                "supported_statement": f"The group had just ten minutes before {time_phrase}.",
            },
            {
                "title": f"{topic_name}: Simple Instructions {variant}",
                "content": (
                    f"Instructions for {notice}: Start in the {place}. "
                    f"Step one: read the example about {topic_lower}. Step two: circle {terms[0]} and {terms[1]}. "
                    f"Step three: ask a partner why {focus_word} is important. "
                    f"{person} should write the answer on {result}. "
                    f"If anyone is unsure, they can look at {setting} for help."
                ),
                "main_idea": f"instructions for a {topic_lower} task",
                "detail_question": "Where should students start?",
                "detail_answer": f"in the {place}",
                "action_question": "What should students circle?",
                "action_answer": f"{terms[0]} and {terms[1]}",
                "purpose_question": f"Where can students look if they are unsure?",
                "purpose_answer": f"at {setting}",
                "reference_phrase": "the answer",
                "reference_answer": f"why {focus_word} is important",
                "supported_statement": f"{person} should write the answer on {result}.",
            },
            {
                "title": f"{topic_name}: A Community Post {variant}",
                "content": (
                    f"Community post: Our {topic_lower} corner is open on {day}. "
                    f"This week, visitors can read a short story about {problem}. "
                    f"The story includes {terms[0]}, {terms[1]}, {focus_word}, and {contrast_word}. "
                    f"{person} will help new visitors connect the words to daily life. "
                    f"At the end, everyone adds one idea to {result}."
                ),
                "main_idea": f"a community post about reading and discussing {topic_lower}",
                "detail_question": "When is the corner open?",
                "detail_answer": f"on {day}",
                "action_question": f"What will {person} help visitors do?",
                "action_answer": "connect the words to daily life",
                "purpose_question": "What does everyone add at the end?",
                "purpose_answer": f"one idea to {result}",
                "reference_phrase": "The story",
                "reference_answer": f"the short story about {problem}",
                "supported_statement": f"The story includes {terms[0]}, {terms[1]}, {focus_word}, and {contrast_word}.",
            },
        ]
        facts = a2_variants[variant - 1]
        content = facts["content"]
        title = facts["title"]
        key_detail = facts["supported_statement"]
        inference = "the activity helps learners connect vocabulary with real situations"
    elif level == "B1":
        b1_variants = [
            {
                "title": f"{topic_name}: A Local News Report {variant}",
                "content": (
                    f"A local learning centre tested a new activity about {topic_lower} on {day}. "
                    f"The activity used a real situation: {problem}. Students first read a short report, then marked evidence for "
                    f"{terms[0]}, {terms[1]}, and {focus_word}.\n\n"
                    f"{person} noticed that the report did not give a simple yes-or-no answer. One paragraph explained a benefit, "
                    f"but another paragraph described a limit. The group discussed both sides before preparing {result}.\n\n"
                    f"The teacher said the goal was not to memorise every sentence. Students had to decide which claim was supported "
                    f"by the report and which claim was only a guess."
                ),
                "main_idea": f"students analyse a report about {topic_lower}",
                "detail_question": "What real situation does the activity use?",
                "detail_answer": problem,
                "action_question": "What did students mark in the report?",
                "action_answer": f"evidence for {terms[0]}, {terms[1]}, and {focus_word}",
                "purpose_question": "What goal did the teacher have?",
                "purpose_answer": "to help students separate supported claims from guesses",
                "reference_phrase": "both sides",
                "reference_answer": "the benefit and the limit described in the report",
                "supported_statement": f"The group discussed both sides before preparing {result}.",
            },
            {
                "title": f"{topic_name}: An Interview Summary {variant}",
                "content": (
                    f"{person} interviews two people about {topic_lower} for a class blog. "
                    f"The first speaker talks about {setting} and says {terms[0]} is easy to understand. "
                    f"The second speaker focuses on {problem} and uses the words {terms[1]}, {focus_word}, and {contrast_word}.\n\n"
                    f"The answers are different, but they share one idea: context matters. "
                    f"{person} writes that readers should compare examples before choosing the best response. "
                    f"The final blog post includes {result} with notes from both speakers."
                ),
                "main_idea": f"an interview summary about different views on {topic_lower}",
                "detail_question": "What does the first speaker talk about?",
                "detail_answer": setting,
                "action_question": "What should readers compare?",
                "action_answer": "examples before choosing the best response",
                "purpose_question": "Why are the two answers useful together?",
                "purpose_answer": "because they show that context matters",
                "reference_phrase": "they",
                "reference_answer": "the two interview answers",
                "supported_statement": f"The final blog post includes {result} with notes from both speakers.",
            },
            {
                "title": f"{topic_name}: A Problem-Solution Text {variant}",
                "content": (
                    f"The text begins with a problem: {problem}. It gives three details linked to {terms[0]}, {terms[1]}, and {focus_word}. "
                    f"Then it describes a practical solution that can be tested in the {place}.\n\n"
                    f"{person} thinks the solution is realistic because it starts small. However, the text warns that one solution may not work "
                    f"for every group. Students must check the evidence before copying the idea.\n\n"
                    f"At the end, the class prepares {result} that lists the problem, the solution, and one remaining question."
                ),
                "main_idea": f"a text that presents a problem and possible solution about {topic_lower}",
                "detail_question": "Where can the practical solution be tested?",
                "detail_answer": f"in the {place}",
                "action_question": "What must students check before copying the idea?",
                "action_answer": "the evidence",
                "purpose_question": "Why does the text include one remaining question?",
                "purpose_answer": "to show that the solution may need more checking",
                "reference_phrase": "the idea",
                "reference_answer": "the practical solution described in the text",
                "supported_statement": f"The class prepares {result} that lists the problem, the solution, and one remaining question.",
            },
            {
                "title": f"{topic_name}: A Short Feature Article {variant}",
                "content": (
                    f"The feature article describes how {public_issue}. It opens with {person}'s visit to {setting}, where people use "
                    f"{terms[0]} and {terms[1]} in ordinary conversation.\n\n"
                    f"The middle section explains why {focus_word} can change the way people understand the issue. "
                    f"A final example about {contrast_word} shows that small choices can have wider effects. "
                    f"The article ends by asking readers to use evidence, not first impressions, when they discuss {topic_lower}."
                ),
                "main_idea": f"a feature article about evidence and everyday choices in {topic_lower}",
                "detail_question": "Where does the article open?",
                "detail_answer": f"with {person}'s visit to {setting}",
                "action_question": "What should readers use when they discuss the topic?",
                "action_answer": "evidence, not first impressions",
                "purpose_question": f"Why is {contrast_word} mentioned?",
                "purpose_answer": "to show that small choices can have wider effects",
                "reference_phrase": "The middle section",
                "reference_answer": f"the part explaining why {focus_word} can change understanding",
                "supported_statement": f"People use {terms[0]} and {terms[1]} in ordinary conversation.",
            },
        ]
        facts = b1_variants[variant - 1]
        content = facts["content"]
        title = facts["title"]
        key_detail = facts["supported_statement"]
        inference = "good readers compare details before accepting a claim"
    else:
        b2_variants = [
            {
                "title": f"{topic_name}: A Balanced Analysis {variant}",
                "content": (
                    f"A recent classroom article treats {topic_lower} as more than {description.lower()}. "
                    f"It begins with {setting}, a familiar example that makes {terms[0]} and {terms[1]} easy to picture. "
                    f"The second section introduces {problem}, which complicates the first impression.\n\n"
                    f"During the seminar, {person} argues that the writer's method is careful rather than dramatic. "
                    f"The article links {focus_word} with short-term benefits, but it connects {contrast_word} with longer-term questions. "
                    f"This structure encourages readers to weigh evidence before accepting a simple conclusion.\n\n"
                    f"The final paragraph does not reject the main idea. Instead, it narrows the claim: a useful solution still depends on audience, resources, and context."
                ),
                "main_idea": f"a balanced analysis of evidence and context in {topic_lower}",
                "detail_question": "What familiar example opens the article?",
                "detail_answer": setting,
                "action_question": "What does the structure encourage readers to do?",
                "action_answer": "weigh evidence before accepting a simple conclusion",
                "purpose_question": "How does the final paragraph change the claim?",
                "purpose_answer": "it narrows the claim instead of rejecting it",
                "reference_phrase": "This structure",
                "reference_answer": f"linking {focus_word} with benefits and {contrast_word} with longer-term questions",
                "supported_statement": f"The article connects {contrast_word} with longer-term questions.",
            },
            {
                "title": f"{topic_name}: An Opinion Column {variant}",
                "content": (
                    f"The opinion column asks whether {public_issue}. The writer begins with a personal scene at {setting}, "
                    f"then broadens the discussion to include {terms[0]}, {terms[1]}, and {focus_word}.\n\n"
                    f"{person} notes that the column is persuasive because it admits uncertainty. "
                    f"It does not pretend that one rule can fit every case. Instead, the writer compares immediate convenience with wider responsibility, "
                    f"especially when {contrast_word} affects people who are not present in the first example.\n\n"
                    f"The column ends with a cautious recommendation: readers should test small changes, collect feedback, and revise their decision if the evidence changes."
                ),
                "main_idea": f"an opinion column about responsibility and evidence in {topic_lower}",
                "detail_question": "What question does the column ask?",
                "detail_answer": f"whether {public_issue}",
                "action_question": "Why does the column seem persuasive to the reader?",
                "action_answer": "because it admits uncertainty",
                "purpose_question": "What does the column recommend?",
                "purpose_answer": "testing small changes, collecting feedback, and revising decisions",
                "reference_phrase": "It",
                "reference_answer": "the opinion column",
                "supported_statement": f"The writer compares immediate convenience with wider responsibility.",
            },
            {
                "title": f"{topic_name}: A Policy Brief {variant}",
                "content": (
                    f"This policy brief examines {problem}. It summarises three pieces of evidence: one about {terms[0]}, one about {terms[1]}, "
                    f"and one about {focus_word}. The brief is written for readers who need a quick but reliable overview.\n\n"
                    f"The strongest section compares cost with impact. {person} highlights a sentence explaining that {contrast_word} may look minor at first, "
                    f"yet it can change the result when many people are involved. The brief therefore avoids simple promises.\n\n"
                    f"Its conclusion recommends a pilot project in the {place}. The project should be measured before it is expanded."
                ),
                "main_idea": f"a policy brief that uses evidence to discuss {topic_lower}",
                "detail_question": "Who is the brief written for?",
                "detail_answer": "readers who need a quick but reliable overview",
                "action_question": "What does the strongest section compare?",
                "action_answer": "cost with impact",
                "purpose_question": "Why should the pilot project be measured?",
                "purpose_answer": "before it is expanded",
                "reference_phrase": "The project",
                "reference_answer": f"the pilot project in the {place}",
                "supported_statement": f"The brief avoids simple promises.",
            },
            {
                "title": f"{topic_name}: A Research Digest {variant}",
                "content": (
                    f"The research digest reviews several short texts about {topic_lower}. One text describes {setting}; another examines {problem}. "
                    f"Together, they show why {terms[0]}, {focus_word}, and {contrast_word} should be read in context rather than as isolated words.\n\n"
                    f"{person} notices a pattern across the texts. Writers who define their terms clearly make stronger arguments, while writers who rely on emotion alone leave gaps. "
                    f"The digest does not tell readers which answer to choose immediately. It teaches them to ask what evidence is missing.\n\n"
                    f"The final note says that advanced reading is a process of comparing sources, checking assumptions, and adjusting conclusions."
                ),
                "main_idea": f"a research digest about comparing sources in {topic_lower}",
                "detail_question": "What pattern does the reader notice?",
                "detail_answer": "writers who define their terms clearly make stronger arguments",
                "action_question": "What does the digest teach readers to ask?",
                "action_answer": "what evidence is missing",
                "purpose_question": "Why are the key words read in context?",
                "purpose_answer": "because they should not be treated as isolated words",
                "reference_phrase": "Together",
                "reference_answer": "the several short texts reviewed in the digest",
                "supported_statement": f"Advanced reading is a process of comparing sources, checking assumptions, and adjusting conclusions.",
            },
        ]
        facts = b2_variants[variant - 1]
        content = facts["content"]
        title = facts["title"]
        key_detail = facts["supported_statement"]
        inference = "the writer values careful, evidence-based interpretation"

    main_idea = facts["main_idea"]
    reference_phrase = facts["reference_phrase"]

    mi_id, mi_text, mi_expl = pick_template(READING_TEMPLATES, level, "main_idea", variant, topic_slug, reference_phrase=reference_phrase, focus_word=focus_word)
    vs_id, vs_text, vs_expl = pick_template(READING_TEMPLATES, level, "vocabulary_scan", variant, topic_slug, reference_phrase=reference_phrase, focus_word=focus_word)
    inf_id, inf_text, inf_expl = pick_template(READING_TEMPLATES, level, "inference", variant, topic_slug, reference_phrase=reference_phrase, focus_word=focus_word)
    ref_id, ref_text, ref_expl = pick_template(READING_TEMPLATES, level, "reference", variant, topic_slug, reference_phrase=reference_phrase, focus_word=focus_word)
    ss_id, ss_text, ss_expl = pick_template(READING_TEMPLATES, level, "supported_statement", variant, topic_slug, reference_phrase=reference_phrase, focus_word=focus_word)

    questions = [
        question(
            "main_idea",
            mi_text,
            main_idea,
            pick_distractors([
                f"an unrelated story with no link to {topic_lower}",
                "a list of grammar rules only",
                "a travel advert for another city",
                "a dictionary page explaining word origins",
                f"a general complaint about {topic_lower} problems",
                "an online product catalog with prices",
                "a collection of poetry and short songs",
                "a list of frequently asked questions only",
            ], 3, level, "main_idea", variant, topic_slug),
            mi_expl,
            variant,
            template_id=mi_id,
        ),
        question(
            "detail",
            facts["detail_question"],
            facts["detail_answer"],
            pick_distractors([
                "at a train station", "in a shop only", "on a sports field",
                "inside a restaurant", "at the local library", "on a busy street",
                "at a doctor's clinic", "in a quiet office"
            ], 3, level, "detail", variant, topic_slug),
            "This detail is stated directly in the passage.",
            variant + 1,
        ),
        question(
            "vocabulary_scan",
            vs_text,
            focus_word,
            pick_distractors([
                f"{focus_word}ing", "unrelated", "yesterday", "tomorrow",
                f"{focus_word}ed", "always", "something", "nothing",
                "sometimes", "everyone"
            ], 3, level, "vocabulary_scan", variant, topic_slug),
            vs_expl,
            variant + 2,
            template_id=vs_id,
        ),
        question(
            "detail_action",
            facts["action_question"],
            facts["action_answer"],
            pick_distractors([
                "copy answers without reading", "leave before the task starts", "ignore the text completely",
                "delete the file without saving", "ask someone else to do it", "write a long letter instead",
                "forget the instructions", "close the book immediately"
            ], 3, level, "detail_action", variant, topic_slug),
            "The passage states this action or task.",
            variant + 3,
        ),
        question(
            "purpose",
            facts["purpose_question"],
            facts["purpose_answer"],
            pick_distractors([
                "to avoid using evidence", "to make the topic unrelated", "to finish without checking details",
                "to waste time during the session", "to show that no one is right", "to ignore the main question",
                "to draw a picture instead", "to practice speaking only"
            ], 3, level, "purpose", variant, topic_slug),
            "The purpose follows from the task described in the passage.",
            variant,
        ),
        question(
            "inference",
            inf_text,
            inference,
            pick_distractors([
                "the text asks readers to guess without evidence",
                "the topic is not connected to real life",
                "the activity has no clear reason",
                "no one should follow the advice",
                "the writer wants readers to stop practising",
                "the characters dislike the whole activity",
                "there is no benefit to checking details",
                "the reader is expected to ignore all instructions"
            ], 3, level, "inference", variant, topic_slug),
            inf_expl,
            variant + 1,
            template_id=inf_id,
        ),
        question(
            "reference",
            ref_text,
            facts["reference_answer"],
            pick_distractors([
                "a word from another passage", "people outside the text", "an answer not mentioned in the passage",
                "a completely different topic or idea", "the title of the next chapter", "something the reader already knows",
                "a random note on the blackboard", "a dictionary meaning of a focus word"
            ], 3, level, "reference", variant, topic_slug),
            ref_expl,
            variant + 2,
            template_id=ref_id,
        ),
        question(
            "supported_statement",
            ss_text,
            key_detail,
            pick_distractors([
                "The passage says every answer is a guess.",
                "The activity has no connection to the topic.",
                "The reader is told to ignore details.",
                "Everyone has already completed the task.",
                "The characters refuse to do any work.",
                "No one is allowed to use a dictionary.",
                "The teacher plans to cancel the next class.",
                "The setting has been changed to a new city."
            ], 3, level, "supported_statement", variant, topic_slug),
            ss_expl,
            variant + 3,
            template_id=ss_id,
        ),
    ]

    return {
        "title": title,
        "content": content,
        "word_count": word_count(content),
        "questions": questions,
        "source_references": SOURCE_REFERENCES,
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
          and (q.skill = 'reading' or q.passage_id is not null)
        """
    )
    deleted_options = cur.rowcount

    cur.execute("delete from quiz_bank_questions where skill = 'reading' or passage_id is not null")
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
                                "sourceReferences": passage.get("source_references", {}),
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
                                    **({"templateId": item["template_id"]} if "template_id" in item else {}),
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
    from backend.core.config import settings

    parser = argparse.ArgumentParser(description="Seed generated CEFR reading passages and quiz questions.")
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
