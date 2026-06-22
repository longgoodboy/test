from __future__ import annotations

import json
import re
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings


LEVELS = ("Starter", "A1", "A2", "B1", "B2")
LEVEL_RANK = {level: index for index, level in enumerate(LEVELS, start=1)}
RANK_LEVEL = {rank: level for level, rank in LEVEL_RANK.items()}
DIFFICULTY_BY_LEVEL = {
    "Starter": "starter",
    "A1": "a1",
    "A2": "a2",
    "B1": "b1",
    "B2": "b2",
}
WORD_RE = re.compile(r"[^a-z0-9-]+")


def normalize_vocab_word(word: str) -> str:
    normalized = WORD_RE.sub("", (word or "").strip().lower())
    if len(normalized) > 4 and normalized.endswith("ies"):
        return f"{normalized[:-3]}y"
    if len(normalized) > 4 and normalized.endswith(("ses", "xes", "zes", "ches", "shes")):
        return normalized[:-2]
    if len(normalized) > 3 and normalized.endswith("s") and not normalized.endswith("ss"):
        return normalized[:-1]
    return normalized


def level_rank(level: str | None) -> int | None:
    return LEVEL_RANK.get(str(level or ""))


def main() -> None:
    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    backup_dir = Path(__file__).resolve().parent / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    backup_path = backup_dir / f"vocabulary_cefr_repair_backup_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.json"

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select
                  q.id::text as question_id,
                  q.cefr_level as question_cefr_level,
                  q.topic_id::text as topic_id,
                  dw.id::text as dictionary_word_id,
                  dw.word,
                  dw.normalized_word,
                  dw.cefr_level as dictionary_cefr_level,
                  dw.difficulty_level
                from quiz_bank_questions q
                join dictionary_words dw on dw.id = q.dictionary_word_id
                where q.skill = 'vocabulary'
                  and q.dictionary_word_id is not null
                order by dw.word, q.cefr_level, q.id
                """
            )
            rows = [dict(row) for row in cur.fetchall()]

            by_lemma: dict[str, list[dict[str, Any]]] = {}
            for row in rows:
                lemma = normalize_vocab_word(str(row.get("normalized_word") or row.get("word") or ""))
                if not lemma:
                    continue
                row["lemma_key"] = lemma
                by_lemma.setdefault(lemma, []).append(row)

            canonical_levels: dict[str, str] = {}
            for lemma, lemma_rows in by_lemma.items():
                dictionary_ranks = [
                    rank
                    for rank in (level_rank(row.get("dictionary_cefr_level")) for row in lemma_rows)
                    if rank is not None
                ]
                question_ranks = [
                    rank
                    for rank in (level_rank(row.get("question_cefr_level")) for row in lemma_rows)
                    if rank is not None
                ]
                chosen_rank = min(dictionary_ranks or question_ranks or [LEVEL_RANK["A1"]])
                canonical_levels[lemma] = RANK_LEVEL[chosen_rank]

            backup_payload = {
                "created_at": datetime.now(UTC).isoformat(),
                "strategy": "One normalized lemma belongs to one CEFR level. Prefer dictionary_words.cefr_level; fallback to lowest quiz_bank_questions.cefr_level.",
                "rows": rows,
                "canonical_levels": canonical_levels,
            }
            backup_path.write_text(json.dumps(backup_payload, ensure_ascii=False, indent=2), encoding="utf-8")

            cur.execute(
                """
                create temporary table tmp_vocab_canonical_levels (
                  lemma_key text primary key,
                  canonical_level text not null,
                  difficulty_level text not null
                ) on commit drop
                """
            )
            cur.executemany(
                """
                insert into tmp_vocab_canonical_levels (lemma_key, canonical_level, difficulty_level)
                values (%s, %s, %s)
                """,
                [
                    (lemma, level, DIFFICULTY_BY_LEVEL[level])
                    for lemma, level in sorted(canonical_levels.items())
                ],
            )

            lemma_sql = """
              case
                when lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) like '%ies'
                  and length(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g'))) > 4
                  then left(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')), length(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g'))) - 3) || 'y'
                when (
                    lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) like '%ses'
                    or lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) like '%xes'
                    or lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) like '%zes'
                    or lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) like '%ches'
                    or lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) like '%shes'
                  )
                  and length(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g'))) > 4
                  then left(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')), length(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g'))) - 2)
                when lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) like '%s'
                  and lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')) not like '%ss'
                  and length(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g'))) > 3
                  then left(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g')), length(lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g'))) - 1)
                else lower(regexp_replace(dw.word, '[^a-z0-9-]', '', 'g'))
              end
            """

            cur.execute(
                f"""
                update quiz_bank_questions q
                set cefr_level = canonical.canonical_level,
                    updated_at = now()
                from dictionary_words dw
                join tmp_vocab_canonical_levels canonical on canonical.lemma_key = {lemma_sql}
                where q.dictionary_word_id = dw.id
                  and q.skill = 'vocabulary'
                  and q.cefr_level is distinct from canonical.canonical_level
                """
            )
            updated_questions = cur.rowcount

            cur.execute(
                f"""
                update dictionary_words dw
                set normalized_word = canonical.lemma_key,
                    cefr_level = canonical.canonical_level,
                    difficulty_level = canonical.difficulty_level,
                    updated_at = now()
                from tmp_vocab_canonical_levels canonical
                where canonical.lemma_key = {lemma_sql}
                  and (
                    dw.normalized_word is distinct from canonical.lemma_key
                    or dw.cefr_level is distinct from canonical.canonical_level
                    or dw.difficulty_level is distinct from canonical.difficulty_level
                  )
                """
            )
            updated_dictionary_words = cur.rowcount

            conn.commit()

    print(f"backup_path={backup_path}")
    print(f"canonical_lemmas={len(canonical_levels)}")
    print(f"quiz_bank_questions_releveled={updated_questions}")
    print(f"dictionary_words_normalized={updated_dictionary_words}")


if __name__ == "__main__":
    main()
