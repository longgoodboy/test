from __future__ import annotations

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings
from backend.database.store import store


def main() -> None:
    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select t.slug, rp.cefr_level, count(*) as passages
                from reading_passages rp
                join quiz_topics t on t.id = rp.topic_id
                group by t.slug, rp.cefr_level
                having count(*) < 4
                order by t.slug, rp.cefr_level
                """
            )
            gaps = [dict(row) for row in cur.fetchall()]
            print(f"coverage_gaps={len(gaps)}")
            if gaps:
                print(gaps)

            cur.execute(
                """
                select id::text as id
                from profiles
                order by created_at nulls last
                limit 1
                """
            )
            user = cur.fetchone()
            if not user:
                print("runtime_generate_skipped=no_profile")
                return

            cur.execute(
                """
                select id::text as id, slug
                from quiz_topics
                where is_active = true
                order by display_order, name
                limit 1
                """
            )
            topic = cur.fetchone()

    quiz = store.generate_quiz(
        user["id"],
        count=5,
        difficulty="beginner",
        question_types=[],
        cefr_level="A1",
        mode="reading",
        topic_id=topic["id"] if topic else None,
    )
    print(f"runtime_mode={quiz.get('mode')}")
    print(f"runtime_passage={bool(quiz.get('passageContent'))}")
    print(f"runtime_questions={len(quiz.get('questions') or [])}")
    print(f"runtime_first_options={len((quiz.get('questions') or [{}])[0].get('options') or [])}")


if __name__ == "__main__":
    main()
