#!/usr/bin/env python3
"""
Scan local Codex Desktop session transcripts and append user prompts to
.ai-log/session.jsonl.

This complements the live Codex hook in .codex/hooks.json and backfills any
missed turns by reading ~/.codex/sessions directly.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

VN_TZ = timezone(timedelta(hours=7))
CODEX_SESSIONS_DIR = Path(
    os.environ.get("CODEX_SESSIONS_DIR", str(Path.home() / ".codex" / "sessions"))
)
CODEX_AUTH_FILE = Path(
    os.environ.get("CODEX_AUTH_FILE", str(Path.home() / ".codex" / "auth.json"))
)
LOG_DIR = Path(os.environ.get("AI_LOG_DIR", ".ai-log"))
LOG_FILE = LOG_DIR / "session.jsonl"
ARCHIVE_DIR = LOG_DIR / "archive"


def git(cmd: str) -> str:
    try:
        return subprocess.check_output(
            cmd.split(), shell=False, text=True, stderr=subprocess.DEVNULL
        ).strip()
    except Exception:
        return ""


def _normalize(path_value: str) -> str:
    if not path_value:
        return ""
    return path_value.strip().lower().replace("/", "\\").rstrip("\\")


def _matches_repo(turn_cwd: str, repo_root_n: str) -> bool:
    if not turn_cwd or not repo_root_n:
        return False
    cwd_n = _normalize(turn_cwd)
    if cwd_n == repo_root_n:
        return True
    if cwd_n.startswith(repo_root_n + "\\"):
        return True
    if repo_root_n.startswith(cwd_n + "\\"):
        return True
    return False


def _resolve_student() -> str:
    if CODEX_AUTH_FILE.exists():
        try:
            auth = json.loads(CODEX_AUTH_FILE.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            auth = {}
        tokens = auth.get("tokens") or {}
        id_token = tokens.get("id_token", "")
        access_token = tokens.get("access_token", "")
        for token in (id_token, access_token):
            parts = token.split(".")
            if len(parts) != 3:
                continue
            payload = parts[1]
            padding = "=" * (-len(payload) % 4)
            try:
                decoded = json.loads(
                    base64.urlsafe_b64decode(payload + padding).decode("utf-8")
                )
            except Exception:
                continue
            email = decoded.get("email") or (
                (decoded.get("https://api.openai.com/profile") or {}).get("email")
            )
            if isinstance(email, str) and email.strip():
                return email.strip()
    return git("git config user.email") or os.environ.get(
        "USERNAME", os.environ.get("USER", "unknown")
    )


def _read_logged_ids() -> set[str]:
    logged: set[str] = set()
    paths = [LOG_FILE]
    if ARCHIVE_DIR.exists():
        paths.extend(sorted(ARCHIVE_DIR.glob("*.jsonl")))
    for path in paths:
        if not path.exists():
            continue
        with open(path, encoding="utf-8-sig") as handle:
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    entry = json.loads(line)
                except json.JSONDecodeError:
                    continue
                entry_id = entry.get("entry_id", "")
                if entry_id:
                    logged.add(entry_id)
    return logged


def _extract_prompt(content: list[dict]) -> str:
    parts: list[str] = []
    for item in content or []:
        if item.get("type") != "input_text":
            continue
        text = item.get("text", "")
        if isinstance(text, str):
            parts.append(text)
    prompt = "\n".join(part for part in parts if part).strip()
    if not prompt:
        return ""
    if prompt.startswith("<environment_context>") and prompt.endswith(
        "</environment_context>"
    ):
        return ""
    return prompt


def _iter_session_files(cutoff: datetime | None) -> list[Path]:
    if not CODEX_SESSIONS_DIR.exists():
        return []
    paths: list[Path] = []
    for path in CODEX_SESSIONS_DIR.rglob("*.jsonl"):
        if cutoff is not None:
            modified = datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc)
            if modified < cutoff.astimezone(timezone.utc):
                continue
        paths.append(path)
    return sorted(paths)


def _to_vn_iso(timestamp: str) -> str:
    if not timestamp:
        return datetime.now(VN_TZ).isoformat()
    try:
        return (
            datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
            .astimezone(VN_TZ)
            .isoformat()
        )
    except ValueError:
        return datetime.now(VN_TZ).isoformat()


def _prompt_entry(
    *,
    ts: str,
    session_id: str,
    turn_id: str,
    model: str,
    repo: str,
    branch: str,
    commit: str,
    student: str,
    prompt: str,
    transcript_path: Path,
) -> dict:
    return {
        "ts": _to_vn_iso(ts),
        "tool": "codex",
        "event": "UserPromptSubmit",
        "entry_id": f"codex-{session_id}-{turn_id}-prompt",
        "session_id": session_id,
        "model": model,
        "repo": repo,
        "branch": branch,
        "commit": commit,
        "student": student,
        "prompt": prompt[:1000],
        "response_summary": "",
        "turn_id": turn_id,
        "transcript_path": str(transcript_path),
    }


def _stop_entry(
    *,
    ts: str,
    session_id: str,
    turn_id: str,
    model: str,
    repo: str,
    branch: str,
    commit: str,
    student: str,
    transcript_path: Path,
) -> dict:
    return {
        "ts": _to_vn_iso(ts),
        "tool": "codex",
        "event": "Stop",
        "entry_id": f"codex-{session_id}-{turn_id}-stop",
        "session_id": session_id,
        "model": model,
        "repo": repo,
        "branch": branch,
        "commit": commit,
        "student": student,
        "prompt": "",
        "response_summary": "",
        "turn_id": turn_id,
        "transcript_path": str(transcript_path),
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Extract Codex Desktop prompts into .ai-log/session.jsonl."
    )
    parser.add_argument(
        "--auto",
        action="store_true",
        help="Scan recent Codex sessions (default window: 168h).",
    )
    parser.add_argument(
        "--hours",
        type=int,
        default=168,
        help="Window in hours when scanning recent sessions (default: 168).",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Ignore the time window and scan every local Codex session.",
    )
    parser.add_argument(
        "--since",
        help="Only keep turns on or after this local date (YYYY-MM-DD).",
    )
    args = parser.parse_args()

    if not CODEX_SESSIONS_DIR.exists():
        print(
            f"[codex-log] No Codex sessions directory found at {CODEX_SESSIONS_DIR}.",
            file=sys.stderr,
        )
        sys.exit(0)

    LOG_DIR.mkdir(exist_ok=True)
    logged_ids = _read_logged_ids()

    cutoff = None
    if not args.all:
        cutoff = datetime.now(VN_TZ) - timedelta(hours=args.hours)

    since_date = None
    if args.since:
        try:
            since_date = datetime.strptime(args.since, "%Y-%m-%d").date()
        except ValueError:
            print("[codex-log] Invalid --since date. Use YYYY-MM-DD.", file=sys.stderr)
            sys.exit(1)

    repo_root_n = _normalize(str(Path.cwd()))
    repo = git("git remote get-url origin").split("/")[-1].replace(".git", "")
    branch = git("git rev-parse --abbrev-ref HEAD")
    commit = git("git rev-parse --short HEAD")
    student = _resolve_student()

    new_entries: list[dict] = []
    session_files = _iter_session_files(cutoff)
    for transcript_path in session_files:
        session_id = ""
        session_model = ""
        turns: dict[str, dict] = {}

        with open(transcript_path, encoding="utf-8") as handle:
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError:
                    continue

                payload = record.get("payload") or {}
                record_type = record.get("type", "")

                if record_type == "session_meta":
                    session_id = payload.get("id", session_id)
                    session_model = payload.get("model", session_model)
                    continue

                if record_type == "turn_context":
                    turn_id = payload.get("turn_id", "")
                    turn_cwd = payload.get("cwd", "")
                    if not turn_id or not _matches_repo(turn_cwd, repo_root_n):
                        continue
                    turns[turn_id] = {
                        "cwd": turn_cwd,
                        "model": payload.get("model", session_model),
                    }
                    continue

                if record_type == "response_item" and payload.get("type") == "message":
                    if payload.get("role") != "user":
                        continue
                    prompt = _extract_prompt(payload.get("content") or [])
                    if not prompt:
                        continue
                    timestamp = record.get("timestamp", "")
                    if since_date is not None:
                        if _to_vn_iso(timestamp)[:10] < since_date.isoformat():
                            continue
                    # User message belongs to the latest matching turn_context.
                    if not turns:
                        continue
                    turn_id = next(reversed(turns))
                    entry_id = f"codex-{session_id}-{turn_id}-prompt"
                    if entry_id in logged_ids:
                        continue
                    turn_meta = turns[turn_id]
                    new_entries.append(
                        _prompt_entry(
                            ts=timestamp,
                            session_id=session_id or transcript_path.stem,
                            turn_id=turn_id,
                            model=turn_meta.get("model", session_model),
                            repo=repo or Path.cwd().name,
                            branch=branch,
                            commit=commit,
                            student=student,
                            prompt=prompt,
                            transcript_path=transcript_path,
                        )
                    )
                    logged_ids.add(entry_id)
                    continue

                if record_type == "event_msg" and payload.get("type") == "task_complete":
                    turn_id = payload.get("turn_id", "")
                    if turn_id not in turns:
                        continue
                    timestamp = record.get("timestamp", "")
                    if since_date is not None:
                        if _to_vn_iso(timestamp)[:10] < since_date.isoformat():
                            continue
                    entry_id = f"codex-{session_id}-{turn_id}-stop"
                    if entry_id in logged_ids:
                        continue
                    turn_meta = turns[turn_id]
                    new_entries.append(
                        _stop_entry(
                            ts=timestamp,
                            session_id=session_id or transcript_path.stem,
                            turn_id=turn_id,
                            model=turn_meta.get("model", session_model),
                            repo=repo or Path.cwd().name,
                            branch=branch,
                            commit=commit,
                            student=student,
                            transcript_path=transcript_path,
                        )
                    )
                    logged_ids.add(entry_id)

    if not new_entries:
        scope = "all" if args.all else f"{args.hours}h"
        print(
            f"[codex-log] No new Codex entries (repo={repo_root_n}, window={scope}).",
            file=sys.stderr,
        )
        sys.exit(0)

    with open(LOG_FILE, "a", encoding="utf-8") as handle:
        for entry in new_entries:
            handle.write(json.dumps(entry, ensure_ascii=False) + "\n")

    print(f"[codex-log] Logged {len(new_entries)} Codex entry(s).", file=sys.stderr)


if __name__ == "__main__":
    main()
