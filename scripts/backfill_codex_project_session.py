#!/usr/bin/env python3
"""
Rebuild .ai-log/session.jsonl for the current project from local Codex data.

Data sources:
- ~/.codex/sessions/**/*.jsonl
- ~/.codex/archived_sessions/**/*.jsonl
- optional student/email hints from existing .ai-log files

This script is designed for "build from scratch" recovery where the project
needs a repo-local session.jsonl reconstructed directly from Codex Desktop
storage on the machine.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

VN_TZ = timezone(timedelta(hours=7))
ROOT = Path.cwd()
LOG_DIR = ROOT / ".ai-log"
LOG_FILE = LOG_DIR / "session.jsonl"
ARCHIVE_DIR = LOG_DIR / "archive"
CODEX_HOME = Path(os.environ.get("CODEX_HOME", str(Path.home() / ".codex")))
CODEX_SESSIONS_DIRS = [
    Path(os.environ.get("CODEX_SESSIONS_DIR", str(CODEX_HOME / "sessions"))),
    CODEX_HOME / "archived_sessions",
]
CODEX_AUTH_FILE = Path(
    os.environ.get("CODEX_AUTH_FILE", str(CODEX_HOME / "auth.json"))
)


def project_markers() -> list[str]:
    markers = {
        str(ROOT),
        ROOT.name,
        str(ROOT / "frontend"),
        str(ROOT / "backend"),
        "frontend/src",
        "backend/",
    }
    return [marker for marker in markers if marker]


def git(cmd: str) -> str:
    try:
        return subprocess.check_output(
            cmd.split(), shell=False, text=True, stderr=subprocess.DEVNULL
        ).strip()
    except Exception:
        return ""


def normalize_path(path_value: str) -> str:
    if not path_value:
        return ""
    return path_value.strip().lower().replace("/", "\\").rstrip("\\")


def matches_repo(turn_cwd: str, repo_root_n: str) -> bool:
    if not turn_cwd or not repo_root_n:
        return False
    cwd_n = normalize_path(turn_cwd)
    if cwd_n == repo_root_n:
        return True
    if cwd_n.startswith(repo_root_n + "\\"):
        return True
    if repo_root_n.startswith(cwd_n + "\\"):
        return True
    return False


def to_vn_iso(timestamp: str) -> str:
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


def decode_auth_email() -> str:
    if CODEX_AUTH_FILE.exists():
        try:
            auth = json.loads(CODEX_AUTH_FILE.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            auth = {}
        tokens = auth.get("tokens") or {}
        for token_name in ("id_token", "access_token"):
            token = tokens.get(token_name, "")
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


def extract_prompt(content: list[dict]) -> str:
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


def build_hint_map() -> dict[tuple[str, str], str]:
    hint_map: dict[tuple[str, str], str] = {}
    candidate_files = []
    if LOG_FILE.exists():
        candidate_files.append(LOG_FILE)
    if ARCHIVE_DIR.exists():
        candidate_files.extend(sorted(ARCHIVE_DIR.glob("*.jsonl")))
    for path in candidate_files:
        try:
            lines = path.read_text(encoding="utf-8-sig").splitlines()
        except OSError:
            continue
        for line in lines:
            if not line.strip():
                continue
            try:
                entry = json.loads(line)
            except json.JSONDecodeError:
                continue
            transcript_path = entry.get("transcript_path", "")
            turn_id = entry.get("turn_id", "")
            student = entry.get("student", "")
            if transcript_path and turn_id and student:
                hint_map[(normalize_path(transcript_path), turn_id)] = student
    return hint_map


def iter_transcript_files() -> list[Path]:
    paths: list[Path] = []
    seen: set[str] = set()
    for base in CODEX_SESSIONS_DIRS:
        if not base.exists():
            continue
        for path in sorted(base.rglob("*.jsonl")):
            key = normalize_path(str(path))
            if key in seen:
                continue
            seen.add(key)
            paths.append(path)
    return sorted(paths)


def transcript_mentions_project(transcript_path: Path, text: str) -> bool:
    text_n = text.lower().replace("/", "\\")
    for marker in project_markers():
        marker_n = marker.lower().replace("/", "\\")
        if marker_n in text_n:
            return True
    transcript_n = normalize_path(str(transcript_path))
    return ROOT.name.lower() in transcript_n


def prompt_entry(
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
        "ts": to_vn_iso(ts),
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


def stop_entry(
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
        "ts": to_vn_iso(ts),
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


def collect_entries(default_student: str, hint_map: dict[tuple[str, str], str]) -> list[dict]:
    repo_root_n = normalize_path(str(ROOT))
    repo = git("git remote get-url origin").split("/")[-1].replace(".git", "") or ROOT.name
    branch = git("git rev-parse --abbrev-ref HEAD")
    commit = git("git rev-parse --short HEAD")
    entries: list[dict] = []
    seen_ids: set[str] = set()

    for transcript_path in iter_transcript_files():
        session_id = transcript_path.stem
        session_model = ""
        turns: dict[str, dict] = {}
        all_turns: dict[str, dict] = {}
        last_turn_id = ""
        last_any_turn_id = ""

        try:
            raw_text = transcript_path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        lines = raw_text.splitlines()
        transcript_related = transcript_mentions_project(transcript_path, raw_text)

        for line in lines:
            if not line.strip():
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
                if not turn_id:
                    continue
                all_turns[turn_id] = {
                    "cwd": turn_cwd,
                    "model": payload.get("model", session_model),
                }
                last_any_turn_id = turn_id
                if not matches_repo(turn_cwd, repo_root_n):
                    continue
                turns[turn_id] = {
                    "cwd": turn_cwd,
                    "model": payload.get("model", session_model),
                }
                last_turn_id = turn_id
                continue

            if record_type == "response_item" and payload.get("type") == "message":
                if payload.get("role") != "user":
                    continue
                prompt = extract_prompt(payload.get("content") or [])
                turn_id = ""
                turn_meta: dict[str, str] | None = None
                if last_turn_id and last_turn_id in turns:
                    turn_id = last_turn_id
                    turn_meta = turns[last_turn_id]
                elif transcript_related and last_any_turn_id and last_any_turn_id in all_turns:
                    turn_id = last_any_turn_id
                    turn_meta = all_turns[last_any_turn_id]
                if not prompt or not turn_id or turn_meta is None:
                    continue
                entry_id = f"codex-{session_id}-{turn_id}-prompt"
                if entry_id in seen_ids:
                    continue
                student = hint_map.get(
                    (normalize_path(str(transcript_path)), turn_id),
                    default_student,
                )
                entries.append(
                    prompt_entry(
                        ts=record.get("timestamp", ""),
                        session_id=session_id,
                        turn_id=turn_id,
                        model=turn_meta.get("model", session_model),
                        repo=repo,
                        branch=branch,
                        commit=commit,
                        student=student,
                        prompt=prompt,
                        transcript_path=transcript_path,
                    )
                )
                seen_ids.add(entry_id)
                continue

            if record_type == "event_msg" and payload.get("type") == "task_complete":
                turn_id = payload.get("turn_id", "")
                turn_meta: dict[str, str] | None = None
                if turn_id and turn_id in turns:
                    turn_meta = turns[turn_id]
                elif transcript_related and turn_id and turn_id in all_turns:
                    turn_meta = all_turns[turn_id]
                if not turn_id or turn_meta is None:
                    continue
                entry_id = f"codex-{session_id}-{turn_id}-stop"
                if entry_id in seen_ids:
                    continue
                student = hint_map.get(
                    (normalize_path(str(transcript_path)), turn_id),
                    default_student,
                )
                entries.append(
                    stop_entry(
                        ts=record.get("timestamp", ""),
                        session_id=session_id,
                        turn_id=turn_id,
                        model=turn_meta.get("model", session_model),
                        repo=repo,
                        branch=branch,
                        commit=commit,
                        student=student,
                        transcript_path=transcript_path,
                    )
                )
                seen_ids.add(entry_id)

    entries.sort(key=lambda item: (item.get("ts", ""), item.get("entry_id", "")))
    return entries


def write_session(entries: list[dict], output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as handle:
        for entry in entries:
            handle.write(json.dumps(entry, ensure_ascii=False) + "\n")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Backfill .ai-log/session.jsonl from local Codex data."
    )
    parser.add_argument(
        "--output",
        default=str(LOG_FILE),
        help="Output JSONL path (default: .ai-log/session.jsonl).",
    )
    parser.add_argument(
        "--report",
        action="store_true",
        help="Print a short summary report after writing.",
    )
    args = parser.parse_args()

    output_path = Path(args.output)
    default_student = decode_auth_email()
    hint_map = build_hint_map()
    entries = collect_entries(default_student=default_student, hint_map=hint_map)
    write_session(entries, output_path)

    if args.report:
        transcript_count = len({entry["transcript_path"] for entry in entries})
        students = sorted({entry.get("student", "") for entry in entries if entry.get("student", "")})
        print(
            json.dumps(
                {
                    "output": str(output_path),
                    "entry_count": len(entries),
                    "transcript_count": transcript_count,
                    "student_values": students,
                    "used_hint_count": len(hint_map),
                    "default_student": default_student,
                },
                ensure_ascii=False,
            )
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
