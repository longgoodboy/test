from __future__ import annotations

import psycopg
from psycopg.rows import dict_row

from backend.core.config import settings


TABLES = [
    "quiz_topics",
    "reading_passages",
    "quiz_bank_questions",
    "quiz_bank_options",
    "quiz_session_questions",
]


def main() -> None:
    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is not configured")

    with psycopg.connect(settings.supabase_db_url, row_factory=dict_row, connect_timeout=15) as conn:
        with conn.cursor() as cur:
            for table in TABLES:
                print(f"TABLE {table}")
                cur.execute(
                    """
                    select column_name, data_type, is_nullable, column_default
                    from information_schema.columns
                    where table_schema = 'public'
                      and table_name = %s
                    order by ordinal_position
                    """,
                    (table,),
                )
                for row in cur.fetchall():
                    print(dict(row))

            print("COUNTS")
            count_queries = [
                "select count(*) as n from quiz_topics",
                "select cefr_level, count(*) as n from reading_passages group by cefr_level order by cefr_level",
                "select skill, cefr_level, count(*) as n from quiz_bank_questions group by skill, cefr_level order by skill, cefr_level",
                "select count(*) as n from quiz_bank_options",
            ]
            for query in count_queries:
                print(query)
                cur.execute(query)
                for row in cur.fetchall():
                    print(dict(row))


if __name__ == "__main__":
    main()
