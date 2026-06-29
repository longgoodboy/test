#!/usr/bin/env python3
from __future__ import annotations

import argparse
import base64
import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

VN_TZ = timezone(timedelta(hours=7))
ROOT = Path.cwd()
LOG_DIR = ROOT / ".ai-log"
ARCHIVE_DIR = LOG_DIR / "archive"
RECOVERY_DIR = LOG_DIR / "recovered"
CODEX_AUTH_FILE = Path.home() / ".codex" / "auth.json"
CODEX_LOG_DB = Path.home() / ".codex" / "logs_2.sqlite"


def _decode_jwt_email(token: str) -> str:
    parts = token.split(".")
    if len(parts) != 3:
        return ""
    payload = parts[1]
    padding = "=" * (-len(payload) % 4)
    try:
        decoded = json.loads(
            base64.urlsafe_b64decode(payload + padding).decode("utf-8")
        )
    except Exception:
        return ""
    email = decoded.get("email") or (
        (decoded.get("https://api.openai.com/profile") or {}).get("email")
    )
    return email.strip() if isinstance(email, str) else ""


def read_current_auth() -> tuple[str, str, datetime | None]:
    if not CODEX_AUTH_FILE.exists():
        return "", "", None
    auth = json.loads(CODEX_AUTH_FILE.read_text(encoding="utf-8"))
    tokens = auth.get("tokens") or {}
    email = _decode_jwt_email(tokens.get("id_token", "")) or _decode_jwt_email(
        tokens.get("access_token", "")
    )
    account_id = tokens.get("account_id", "")
    refreshed_at = auth.get("last_refresh")
    if not refreshed_at:
        return email, account_id, None
    try:
        dt = datetime.fromisoformat(refreshed_at.replace("Z", "+00:00"))
    except ValueError:
        return email, account_id, None
    return email, account_id, dt.astimezone(VN_TZ)


def iter_log_files() -> list[Path]:
    paths = sorted(ARCHIVE_DIR.glob("*.jsonl"))
    session_log = LOG_DIR / "session.jsonl"
    if session_log.exists():
        paths.append(session_log)
    return paths


def read_entries() -> list[tuple[Path, dict]]:
    rows: list[tuple[Path, dict]] = []
    for path in iter_log_files():
        for raw in path.read_text(encoding="utf-8-sig").splitlines():
            if not raw.strip():
                continue
            try:
                entry = json.loads(raw)
            except json.JSONDecodeError:
                continue
            rows.append((path, entry))
    return rows


def parse_ts(ts: str) -> datetime | None:
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00"))
    except ValueError:
        return None


def find_candidates(target_email: str, auth_refresh_vn: datetime | None) -> list[dict]:
    if not target_email or auth_refresh_vn is None:
        return []
    candidates: list[dict] = []
    for source_path, entry in read_entries():
        if entry.get("tool") != "codex":
            continue
        ts = parse_ts(entry.get("ts", ""))
        if ts is None or ts.astimezone(VN_TZ) < auth_refresh_vn:
            continue
        student = entry.get("student", "")
        if student == target_email:
            continue
        fixed = dict(entry)
        fixed["student"] = target_email
        fixed["recovered_from"] = str(source_path)
        fixed["recovery_reason"] = (
            "Entry timestamp is on or after the current Codex auth refresh time."
        )
        candidates.append(fixed)
    return candidates


def write_recovery_file(target_email: str, entries: list[dict]) -> Path | None:
    if not entries:
        return None
    RECOVERY_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(VN_TZ).strftime("%Y-%m-%d_%H-%M-%S")
    safe_email = target_email.replace("@", "_at_")
    output = RECOVERY_DIR / f"{stamp}_{safe_email}.jsonl"
    with output.open("w", encoding="utf-8") as handle:
        for entry in entries:
            handle.write(json.dumps(entry, ensure_ascii=False) + "\n")
    return output


def read_auth_log_events(limit: int = 20) -> list[dict]:
    if not CODEX_LOG_DB.exists():
        return []
    con = sqlite3.connect(CODEX_LOG_DB)
    try:
        cur = con.cursor()
        rows = cur.execute(
            """
            select ts, level, target, feedback_log_body
            from logs
            where target = 'codex_login::auth::manager'
            order by ts desc
            limit ?
            """,
            (limit,),
        ).fetchall()
    finally:
        con.close()
    results: list[dict] = []
    for ts, level, target, body in rows:
        ts_dt = datetime.fromtimestamp(ts, tz=timezone.utc).astimezone(VN_TZ)
        results.append(
            {
                "ts": ts_dt.isoformat(),
                "level": level,
                "target": target,
                "body": (body or "")[:400],
            }
        )
    return results


def search_internal_log_mentions(needle: str, limit: int = 20) -> list[dict]:
    if not needle or not CODEX_LOG_DB.exists():
        return []
    con = sqlite3.connect(CODEX_LOG_DB)
    try:
        cur = con.cursor()
        rows = cur.execute(
            """
            select ts, level, target, feedback_log_body
            from logs
            where feedback_log_body like ?
            order by ts desc
            limit ?
            """,
            (f"%{needle}%", limit),
        ).fetchall()
    finally:
        con.close()
    results: list[dict] = []
    for ts, level, target, body in rows:
        ts_dt = datetime.fromtimestamp(ts, tz=timezone.utc).astimezone(VN_TZ)
        results.append(
            {
                "ts": ts_dt.isoformat(),
                "level": level,
                "target": target,
                "body": (body or "")[:240],
            }
        )
    return results


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()

    email, account_id, auth_refresh_vn = read_current_auth()
    print(
        json.dumps(
            {
                "current_email": email,
                "current_account_id": account_id,
                "auth_refresh_vn": auth_refresh_vn.isoformat()
                if auth_refresh_vn is not None
                else None,
            },
            ensure_ascii=False,
        )
    )

    candidates = find_candidates(email, auth_refresh_vn)
    print(json.dumps({"candidate_count": len(candidates)}, ensure_ascii=False))
    if candidates:
        print(json.dumps(candidates[:5], ensure_ascii=False))

    if args.apply and candidates:
        output = write_recovery_file(email, candidates)
        print(json.dumps({"recovery_file": str(output)}, ensure_ascii=False))

    auth_events = read_auth_log_events()
    print(
        json.dumps(
            {"recent_auth_events": auth_events},
            ensure_ascii=False,
        )
    )
    print(
        json.dumps(
            {
                "email_mentions": search_internal_log_mentions(email),
                "account_id_mentions": search_internal_log_mentions(account_id),
            },
            ensure_ascii=False,
        )
    )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
