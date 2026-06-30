from datetime import datetime, time, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi import HTTPException

from backend.notifications import service
from backend.notifications.constants import OUTBOX_CANCELLED, OUTBOX_FAILED, OUTBOX_PENDING, OUTBOX_SENT, OUTBOX_SKIPPED
from backend.notifications.email_client import EmailSendResult
from backend.notifications.reminder_time import calculate_next_run, validate_days_of_week
from backend.notifications.repository import NotificationRepository, build_payload
from backend.notifications.web_push_client import PushSendResult
from backend.notifications.worker import process_event, run_once


class FakePushClient:
    def __init__(self, result: PushSendResult):
        self.result = result
        self.sent = []

    def send(self, subscription, payload):
        self.sent.append((subscription["id"], payload["reminderId"]))
        return self.result


class FakeEmailClient:
    def __init__(self, result: EmailSendResult):
        self.result = result
        self.sent = []

    def send(self, profile, payload):
        self.sent.append((profile["email"], payload["reminderId"]))
        return self.result


def add_subscription(repo: NotificationRepository, user_id: str) -> dict:
    return repo.upsert_subscription(
        user_id=user_id,
        installation_id=str(uuid4()),
        endpoint=f"https://push.example.test/{uuid4()}",
        p256dh_key="p256dh-key",
        auth_key="auth-key",
        content_encoding="aes128gcm",
        platform="web",
        user_agent="pytest",
    )


def enqueue_now(repo: NotificationRepository, user_id: str, reminder_id: str = "reminder-1") -> dict:
    scheduled_at = datetime.now(timezone.utc)
    row = repo.enqueue_outbox(
        user_id=user_id,
        reminder_id=reminder_id,
        scheduled_at=scheduled_at,
        payload=build_payload(reminder_id, scheduled_at),
    )
    return repo.claim_due_outbox(limit=1, worker_id="pytest-worker")[0] if row else row


def test_calculate_next_run_uses_user_timezone():
    now = datetime(2026, 6, 15, 2, 0, tzinfo=timezone.utc)

    next_run = calculate_next_run(time(20, 0), [1], "Asia/Ho_Chi_Minh", now)

    assert next_run == datetime(2026, 6, 15, 13, 0, tzinfo=timezone.utc)


def test_calculate_next_run_skips_to_next_week_after_local_time_passed():
    now = datetime(2026, 6, 15, 14, 30, tzinfo=timezone.utc)

    next_run = calculate_next_run(time(20, 0), [1], "Asia/Ho_Chi_Minh", now)

    assert next_run == datetime(2026, 6, 22, 13, 0, tzinfo=timezone.utc)


def test_validate_days_normalizes_duplicates_and_rejects_out_of_range_values():
    assert validate_days_of_week([5, 1, 1]) == [1, 5]

    with pytest.raises(ValueError):
        validate_days_of_week([0, 8])


def test_run_once_schedules_due_reminder_and_marks_sent():
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    add_subscription(repo, user_id)
    reminder = repo.create_reminder(
        user_id=user_id,
        reminder_time=time(9, 0),
        days_of_week=[1],
        timezone_name="UTC",
        is_enabled=True,
        now_utc=datetime(2026, 6, 15, 8, 0, tzinfo=timezone.utc),
    )
    repo._reminders[reminder["id"]]["next_run_at"] = datetime.now(timezone.utc) - timedelta(seconds=1)

    counts = run_once(repo=repo, push_client=FakePushClient(PushSendResult("success")), worker_id="pytest-worker")

    assert counts["scheduled"] == 1
    assert counts["sent"] == 1
    assert list(repo._outbox.values())[0]["status"] == OUTBOX_SENT


def test_recent_notifications_returns_sent_payload():
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    add_subscription(repo, user_id)
    event = enqueue_now(repo, user_id)

    process_event(event, repo=repo, push_client=FakePushClient(PushSendResult("success")))

    recent = service.list_recent_notifications(user_id, repo=repo)

    assert len(recent) == 1
    assert recent[0]["id"] == event["id"]
    assert recent[0]["payload"]["reminderId"] == "reminder-1"
    assert recent[0]["payload"]["type"] == "daily_study_reminder"


def test_build_payload_uses_english_when_language_is_en():
    payload = build_payload("reminder-en", datetime.now(timezone.utc), "en")

    assert payload["language"] == "en"
    assert payload["title"] == "It's study time! 📚"
    assert payload["body"] == "Buddy is waiting for you. Start a short focus session now!"


def test_create_unlock_notification_uses_preferred_reminder_language():
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    repo.create_reminder(
        user_id=user_id,
        reminder_time=time(9, 0),
        days_of_week=[1],
        timezone_name="UTC",
        is_enabled=True,
        language="en",
        now_utc=datetime(2026, 6, 15, 8, 0, tzinfo=timezone.utc),
    )

    created = service.create_unlock_notification(
        user_id,
        item_name="Naruto",
        item_kind="model",
        cost=25,
        target_url="/buddy-room",
        repo=repo,
    )

    assert created["payload"]["language"] == "en"
    assert created["payload"]["title"] == "You unlocked Naruto!"
    assert created["payload"]["body"] == "You unlocked the model Naruto for 25 coins."


def test_run_once_sends_email_for_due_reminder(monkeypatch):
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    add_subscription(repo, user_id)
    repo.upsert_user_profile(user_id=user_id, email="learner@example.test", display_name="Learner")
    reminder = repo.create_reminder(
        user_id=user_id,
        reminder_time=time(9, 0),
        days_of_week=[1],
        timezone_name="UTC",
        is_enabled=True,
        now_utc=datetime(2026, 6, 15, 8, 0, tzinfo=timezone.utc),
    )
    repo._reminders[reminder["id"]]["next_run_at"] = datetime.now(timezone.utc) - timedelta(seconds=1)
    mailer = FakeEmailClient(EmailSendResult("success"))
    monkeypatch.setattr(service.settings, "email_notifications_enabled", True)

    counts = run_once(
        repo=repo,
        push_client=FakePushClient(PushSendResult("success")),
        mailer=mailer,
        worker_id="pytest-worker",
    )

    assert counts["scheduled"] == 1
    assert counts["sent"] == 1
    assert mailer.sent == [("learner@example.test", reminder["id"])]
    assert list(repo._email_deliveries.values())[0]["status"] == "sent"


def test_process_event_can_send_email_without_push_subscription(monkeypatch):
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    repo.upsert_user_profile(user_id=user_id, email="learner@example.test", display_name="Learner")
    event = enqueue_now(repo, user_id)
    mailer = FakeEmailClient(EmailSendResult("success"))
    monkeypatch.setattr(service.settings, "email_notifications_enabled", True)

    status = process_event(
        event,
        repo=repo,
        push_client=FakePushClient(PushSendResult("success")),
        mailer=mailer,
    )

    assert status == "sent"
    assert repo._outbox[event["id"]]["status"] == OUTBOX_SENT
    assert mailer.sent == [("learner@example.test", "reminder-1")]


def test_process_event_skips_when_user_has_no_active_subscriptions():
    repo = NotificationRepository(use_postgres=False)
    event = enqueue_now(repo, str(uuid4()))

    status = process_event(event, repo=repo, push_client=FakePushClient(PushSendResult("success")))

    assert status == "skipped"
    assert repo._outbox[event["id"]]["status"] == OUTBOX_SKIPPED


def test_process_event_deactivates_permanent_failures():
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    subscription = add_subscription(repo, user_id)
    event = enqueue_now(repo, user_id)

    status = process_event(
        event,
        repo=repo,
        push_client=FakePushClient(PushSendResult("permanent", "http_410", "Gone")),
    )

    assert status == "failed"
    assert repo._outbox[event["id"]]["status"] == OUTBOX_FAILED
    assert repo._subscriptions[subscription["id"]]["is_active"] is False


def test_delete_reminder_removes_row_and_cancels_pending_outbox():
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    reminder = repo.create_reminder(
        user_id=user_id,
        reminder_time=time(9, 0),
        days_of_week=[1],
        timezone_name="UTC",
        is_enabled=True,
        now_utc=datetime(2026, 6, 15, 8, 0, tzinfo=timezone.utc),
    )
    event = repo.enqueue_outbox(
        user_id=user_id,
        reminder_id=reminder["id"],
        scheduled_at=datetime.now(timezone.utc) + timedelta(minutes=5),
        payload=build_payload(reminder["id"], datetime.now(timezone.utc)),
    )
    assert repo._outbox[event["id"]]["status"] == OUTBOX_PENDING

    deleted = repo.delete_reminder(user_id, reminder["id"])

    assert deleted["id"] == reminder["id"]
    assert repo.get_reminder(user_id, reminder["id"]) is None
    assert repo._outbox[event["id"]]["status"] == OUTBOX_CANCELLED


def test_enqueue_test_notification_respects_backend_flag(monkeypatch):
    repo = NotificationRepository(use_postgres=False)
    monkeypatch.setattr(service.settings, "enable_notification_test_endpoint", False)
    monkeypatch.setattr(service.settings, "vite_enable_notification_test", False)
    monkeypatch.setattr(service.settings, "environment", "development")

    with pytest.raises(HTTPException) as exc:
        service.enqueue_test_notification(str(uuid4()), repo=repo)

    assert exc.value.status_code == 404


def test_enqueue_test_notification_allows_vite_local_flag(monkeypatch):
    repo = NotificationRepository(use_postgres=False)
    user_id = str(uuid4())
    add_subscription(repo, user_id)
    monkeypatch.setattr(service.settings, "enable_notification_test_endpoint", False)
    monkeypatch.setattr(service.settings, "vite_enable_notification_test", True)
    monkeypatch.setattr(service.settings, "environment", "development")

    row = service.enqueue_test_notification(user_id, repo=repo, push_client=FakePushClient(PushSendResult("success")))

    assert row["eventType"] == "DAILY_STUDY_REMINDER"
    assert row["deliveryStatus"] == "sent"
    assert list(repo._outbox.values())[0]["status"] == OUTBOX_SENT


def test_enqueue_test_notification_requires_active_subscription(monkeypatch):
    repo = NotificationRepository(use_postgres=False)
    monkeypatch.setattr(service.settings, "enable_notification_test_endpoint", True)
    monkeypatch.setattr(service.settings, "environment", "development")

    with pytest.raises(HTTPException) as exc:
        service.enqueue_test_notification(str(uuid4()), repo=repo)

    assert exc.value.status_code == 400
