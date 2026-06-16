from datetime import timedelta

import pytest
from fastapi import HTTPException

from backend.auth import email_otp, service
from backend.core.config import settings
from backend.database import store as store_module
from backend.database.store import AppStore


class FakeOtpEmailClient:
    def __init__(self):
        self.sent: list[tuple[str, str]] = []
        self.should_fail = False

    def send(self, recipient: str, otp: str):
        if self.should_fail:
            return email_otp.OtpEmailResult("transient", "smtp_error", "failed")
        self.sent.append((recipient, otp))
        return email_otp.OtpEmailResult("success")


@pytest.fixture
def otp_context(monkeypatch):
    app_store = AppStore()
    fake_email = FakeOtpEmailClient()
    email_otp._ip_send_windows.clear()
    monkeypatch.setattr(store_module, "postgres_db", None)
    monkeypatch.setattr(store_module, "supabase", None)
    monkeypatch.setattr(service, "store", app_store)
    monkeypatch.setattr(service, "otp_email_client", fake_email)
    monkeypatch.setattr(settings, "email_notifications_enabled", True)
    monkeypatch.setattr(settings, "otp_pepper", "unit-test-otp-pepper")
    monkeypatch.setattr(settings, "otp_expires_minutes", 5)
    monkeypatch.setattr(settings, "otp_resend_cooldown_seconds", 60)
    monkeypatch.setattr(settings, "otp_max_attempts", 5)
    monkeypatch.setattr(settings, "otp_max_sends_per_15_minutes", 5)
    return app_store, fake_email


def detail_code(exc: HTTPException) -> str:
    return exc.detail["code"]


def test_register_creates_unverified_user_and_sends_hashed_otp(otp_context):
    app_store, fake_email = otp_context

    result = service.register("learner@example.com", "password123")
    user = app_store.get_user_by_email("learner@example.com")
    otp_row = app_store.get_email_verification_otp(result["verification_session_id"])

    assert result["verification_required"] is True
    assert "access_token" not in result
    assert user["is_email_verified"] is False
    assert fake_email.sent[0][0] == "learner@example.com"
    assert fake_email.sent[0][1].isdigit()
    assert len(fake_email.sent[0][1]) == 6
    assert otp_row["otp_hash"] != fake_email.sent[0][1]


def test_verify_email_with_correct_otp_returns_token(otp_context):
    app_store, fake_email = otp_context
    result = service.register("verify@example.com", "password123")
    otp = fake_email.sent[-1][1]

    verified = service.verify_email(result["verification_session_id"], otp)
    user = app_store.get_user_by_email("verify@example.com")
    otp_row = app_store.get_email_verification_otp(result["verification_session_id"])

    assert verified["access_token"]
    assert user["is_email_verified"] is True
    assert otp_row["used_at"]


def test_unverified_user_cannot_login(otp_context):
    service.register("pending@example.com", "password123")

    with pytest.raises(HTTPException) as exc:
        service.login("pending@example.com", "password123")

    assert detail_code(exc.value) == "EMAIL_NOT_VERIFIED"


def test_invalid_otp_increments_attempt_count(otp_context):
    app_store, _fake_email = otp_context
    result = service.register("wrong@example.com", "password123")

    with pytest.raises(HTTPException) as exc:
        service.verify_email(result["verification_session_id"], "000000")

    otp_row = app_store.get_email_verification_otp(result["verification_session_id"])
    assert detail_code(exc.value) == "OTP_INVALID"
    assert otp_row["attempt_count"] == 1


def test_expired_otp_is_rejected(otp_context):
    app_store, fake_email = otp_context
    result = service.register("expired@example.com", "password123")
    otp = fake_email.sent[-1][1]
    app_store.update_email_verification_otp(result["verification_session_id"], {"expires_at": email_otp.now_utc() - timedelta(seconds=1)})

    with pytest.raises(HTTPException) as exc:
        service.verify_email(result["verification_session_id"], otp)

    assert detail_code(exc.value) == "OTP_EXPIRED"


def test_resend_invalidates_old_otp(otp_context, monkeypatch):
    app_store, fake_email = otp_context
    result = service.register("resend@example.com", "password123")
    old_session_id = result["verification_session_id"]
    old_otp = fake_email.sent[-1][1]
    monkeypatch.setattr(settings, "otp_resend_cooldown_seconds", 0)

    resent = service.resend_verification_otp(old_session_id)

    old_row = app_store.get_email_verification_otp(old_session_id)
    assert old_row["used_at"]
    with pytest.raises(HTTPException) as exc:
        service.verify_email(old_session_id, old_otp)
    assert detail_code(exc.value) == "OTP_ALREADY_USED"
    assert resent["verification_session_id"] != old_session_id


def test_resend_before_cooldown_is_rejected(otp_context):
    result = service.register("cooldown@example.com", "password123")

    with pytest.raises(HTTPException) as exc:
        service.resend_verification_otp(result["verification_session_id"])

    assert detail_code(exc.value) == "OTP_RESEND_TOO_SOON"


def test_email_send_failure_returns_safe_error(otp_context):
    _app_store, fake_email = otp_context
    fake_email.should_fail = True

    with pytest.raises(HTTPException) as exc:
        service.register("smtp-fail@example.com", "password123")

    assert detail_code(exc.value) == "EMAIL_SEND_FAILED"
