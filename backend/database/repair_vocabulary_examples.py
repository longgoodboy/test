from __future__ import annotations

import argparse
import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings
from backend.database.vocabulary_examples import (
    build_vocabulary_example,
    infer_vocabulary_part_of_speech,
    is_low_quality_vocabulary_example,
    is_placeholder_vocabulary_example,
)


def needs_example_repair(value: object, *, refresh_all: bool = False) -> bool:
    if refresh_all:
        return True
    text = str(value or "").strip()
    return not text or is_placeholder_vocabulary_example(text) or is_low_quality_vocabulary_example(text)


def load_vocabulary_links(cur: Any) -> list[dict[str, Any]]:
    cur.execute(
        """
        select
          q.id::text as question_id,
          q.explanation,
          q.question_payload,
          q.correct_answer_payload,
          dw.id::text as dictionary_word_id,
          dw.word,
          dw.type,
          dw.example as dictionary_example,
          qt.slug as topic_slug,
          qt.name as topic_name,
          q.cefr_level
        from quiz_bank_questions q
        join dictionary_words dw on dw.id = q.dictionary_word_id
        join quiz_topics qt on qt.id = q.topic_id
        where q.skill = 'vocabulary'
          and q.dictionary_word_id is not null
        order by
          dw.id,
          case when q.topic_id in (
            select dwt.topic_id
            from dictionary_word_topics dwt
            where dwt.dictionary_word_id = dw.id
              and dwt.is_primary = true
          ) then 0 else 1 end,
          qt.slug,
          q.cefr_level
        """
    )
    return [dict(row) for row in cur.fetchall()]


def enrich_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    enriched: list[dict[str, Any]] = []
    for row in rows:
        payload = dict(row.get("correct_answer_payload") or {})
        next_row = dict(row)
        next_row["meaning"] = payload.get("answer") or row.get("meaning") or ""
        next_row["part_of_speech"] = infer_vocabulary_part_of_speech(
            str(row["word"]),
            topic_slug=str(row["topic_slug"]),
            part_of_speech=str(row.get("type") or ""),
        )
        enriched.append(next_row)
    return enriched


def build_repairs(
    rows: list[dict[str, Any]],
    *,
    refresh_all: bool = False,
) -> tuple[list[dict[str, Any]], dict[str, dict[str, Any]]]:
    question_repairs: list[dict[str, Any]] = []
    dictionary_repairs: dict[str, dict[str, Any]] = {}

    for row in rows:
        part_of_speech = str(row.get("part_of_speech") or "")
        example = build_vocabulary_example(
            str(row["word"]),
            topic_slug=str(row["topic_slug"]),
            topic_name=str(row["topic_name"]),
            part_of_speech=part_of_speech,
        )
        payload = dict(row.get("question_payload") or {})
        payload_example = payload.get("example")
        repair_explanation = needs_example_repair(row.get("explanation"), refresh_all=refresh_all)
        repair_payload = needs_example_repair(payload_example, refresh_all=refresh_all)
        repair_part_of_speech = (
            (repair_explanation or repair_payload or refresh_all)
            and str(payload.get("partOfSpeech") or "").strip().lower() != part_of_speech.lower()
        )

        if repair_explanation or repair_payload or repair_part_of_speech:
            next_payload = dict(payload)
            if repair_payload:
                next_payload["example"] = example
            if repair_part_of_speech:
                next_payload["partOfSpeech"] = part_of_speech
            question_repairs.append(
                {
                    "id": row["question_id"],
                    "old_explanation": row.get("explanation"),
                    "new_explanation": example if repair_explanation else row.get("explanation"),
                    "old_question_payload": payload,
                    "new_question_payload": next_payload,
                    "word": row["word"],
                    "topic_slug": row["topic_slug"],
                    "cefr_level": row["cefr_level"],
                    "part_of_speech": part_of_speech,
                }
            )

        dictionary_id = str(row["dictionary_word_id"])
        if dictionary_id not in dictionary_repairs and needs_example_repair(row.get("dictionary_example"), refresh_all=refresh_all):
            dictionary_repairs[dictionary_id] = {
                "id": dictionary_id,
                "old_example": row.get("dictionary_example"),
                "new_example": example,
                "word": row["word"],
                "topic_slug": row["topic_slug"],
            }

    return question_repairs, dictionary_repairs


def backup_repairs(question_repairs: list[dict[str, Any]], dictionary_repairs: dict[str, dict[str, Any]]) -> Path:
    backup_dir = Path(__file__).resolve().parent / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    backup_path = backup_dir / f"vocabulary_examples_repair_backup_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.json"
    backup = {
        "created_at": datetime.now(UTC).isoformat(),
        "quiz_bank_questions": [
            {
                "id": row["id"],
                "explanation": row["old_explanation"],
                "question_payload": row["old_question_payload"],
                "word": row["word"],
                "topic_slug": row["topic_slug"],
                "cefr_level": row["cefr_level"],
            }
            for row in question_repairs
        ],
        "dictionary_words": [
            {
                "id": row["id"],
                "example": row["old_example"],
                "word": row["word"],
                "topic_slug": row["topic_slug"],
            }
            for row in dictionary_repairs.values()
        ],
    }
    backup_path.write_text(json.dumps(backup, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
    return backup_path


def _chunks(items: list[Any], size: int) -> list[list[Any]]:
    return [items[index : index + size] for index in range(0, len(items), size)]


def apply_repairs(
    conn: Any,
    cur: Any,
    question_repairs: list[dict[str, Any]],
    dictionary_repairs: dict[str, dict[str, Any]],
    *,
    chunk_size: int,
) -> None:
    question_params = [
        (
            row["new_explanation"],
            json.dumps(row["new_question_payload"], ensure_ascii=False),
            row["id"],
        )
        for row in question_repairs
    ]
    if question_params:
        for index, chunk in enumerate(_chunks(question_params, chunk_size), start=1):
            cur.executemany(
                """
                update quiz_bank_questions
                set explanation = %s,
                    question_payload = %s::jsonb,
                    updated_at = now()
                where id = %s::uuid
                """,
                chunk,
            )
            conn.commit()
            print(f"updated_quiz_bank_questions={min(index * chunk_size, len(question_params))}/{len(question_params)}")

    dictionary_params = [
        (row["new_example"], row["id"])
        for row in dictionary_repairs.values()
    ]
    if dictionary_params:
        for index, chunk in enumerate(_chunks(dictionary_params, chunk_size), start=1):
            cur.executemany(
                """
                update dictionary_words
                set example = %s,
                    updated_at = now()
                where id = %s::uuid
                """,
                chunk,
            )
            conn.commit()
            print(f"updated_dictionary_words={min(index * chunk_size, len(dictionary_params))}/{len(dictionary_params)}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Repair placeholder vocabulary examples.")
    parser.add_argument("--apply", action="store_true", help="Apply updates. Without this flag, only prints a dry-run summary.")
    parser.add_argument("--refresh-all", action="store_true", help="Regenerate every vocabulary example, including old generated templates.")
    parser.add_argument("--chunk-size", type=int, default=50, help="Rows to update per commit when applying repairs.")
    args = parser.parse_args()

    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            rows = enrich_rows(load_vocabulary_links(cur))
            question_repairs, dictionary_repairs = build_repairs(rows, refresh_all=args.refresh_all)

            print(f"vocabulary_links={len(rows)}")
            print(f"quiz_bank_questions_to_repair={len(question_repairs)}")
            print(f"dictionary_words_to_repair={len(dictionary_repairs)}")
            for row in question_repairs[:10]:
                print(f"preview question={row['id']} {row['topic_slug']} {row['word']!r}: {row['new_explanation']}")

            if not args.apply:
                conn.rollback()
                print("dry_run=true")
                return

            backup_path = backup_repairs(question_repairs, dictionary_repairs)
            cur.execute("set local statement_timeout = '5min'")
            apply_repairs(
                conn,
                cur,
                question_repairs,
                dictionary_repairs,
                chunk_size=max(1, min(args.chunk_size, 250)),
            )

    print(f"backup_path={backup_path}")
    print("applied=true")


if __name__ == "__main__":
    main()
