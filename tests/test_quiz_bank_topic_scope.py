import pytest
from fastapi import HTTPException

from backend.database.store import AppStore


class EmptyPassagePostgres:
    def __init__(self):
        self.fetch_one_calls = []
        self.fetch_all_calls = []

    def fetch_one(self, query, params=()):
        self.fetch_one_calls.append((query, params))
        return None

    def fetch_all(self, query, params=()):
        self.fetch_all_calls.append((query, params))
        return []


@pytest.mark.parametrize(
    ("mode", "expected_detail"),
    [
        ("reading", "Reading quiz bank is empty for this level/topic. Please seed reading quiz data."),
        ("listening", "Listening quiz bank is empty for this level/topic. Please seed listening quiz data."),
    ],
)
def test_reading_and_listening_do_not_fallback_to_other_topics(monkeypatch, mode, expected_detail):
    fake_db = EmptyPassagePostgres()
    monkeypatch.setattr("backend.database.store.postgres_db", fake_db)
    app_store = AppStore()

    with pytest.raises(HTTPException) as error:
        app_store.generate_quiz(
            "00000000-0000-0000-0000-000000000010",
            count=5,
            cefr_level="A1",
            mode=mode,
            topic_id="00000000-0000-0000-0000-000000000020",
        )

    assert error.value.status_code == 400
    assert error.value.detail == expected_detail
    assert len(fake_db.fetch_one_calls) == 1
    assert "topic_id = %s::uuid" in fake_db.fetch_one_calls[0][0]
    assert fake_db.fetch_one_calls[0][1] == ("A1", "00000000-0000-0000-0000-000000000020")
    assert fake_db.fetch_all_calls == []
