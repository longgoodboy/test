#!/usr/bin/env python3
"""
Watch local Codex Desktop session transcripts and mirror new entries into the
project's .ai-log/session.jsonl in near real time.
"""
from __future__ import annotations

import base64
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

VN_TZ = timezone(timedelta(hours=7))
ROOT = Path.cwd()
CODEX_SESSIONS_DIR = Path(
    os.environ.get("CODEX_SESSIONS_DIR", str(Path.home() / ".codex" / "sessions"))
)
CODEX_AUTH_FILE = Path(
    os.environ.get("CODEX_AUTH_FILE", str(Path.home() / ".codex" / "auth.json"))
)
LOG_DIR = Path(os.environ.get("AI_LOG_DIR", ".ai-log"))
LOG_FILE = LOG_DIR / "session.jsonl"
STATE_FILE = LOG_DIR / ".codex-watch-state.json"
PID_FILE = LOG_DIR / "codex-watch.pid"
POLL_SECONDS = float(os.environ.get("CODEX_WATCH_POLL_SECONDS", "2"))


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


def resolve_student() -> str:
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


def read_logged_ids() -> set[str]:
    logged: set[str] = set()
    if not LOG_FILE.exists():
        return logged
    with open(LOG_FILE, encoding="utf-8-sig") as handle:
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


def load_state() -> dict:
    if not STATE_FILE.exists():
        return {"files": {}}
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"files": {}}


def save_state(state: dict) -> None:
    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def append_entry(entry: dict) -> None:
    LOG_DIR.mkdir(exist_ok=True)
    with open(LOG_FILE, "a", encoding="utf-8") as handle:
        handle.write(json.dumps(entry, ensure_ascii=False) + "\n")


def prompt_entry(
    *,
    timestamp: str,
    session_id: str,
    turn_id: str,
    model: str,
    repo: str,
    branch: str,
    commit: str,
    student: str,
    prompt: str,
    transcript_path: str,
) -> dict:
    return {
        "ts": to_vn_iso(timestamp),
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
        "transcript_path": transcript_path,
    }


def stop_entry(
    *,
    timestamp: str,
    session_id: str,
    turn_id: str,
    model: str,
    repo: str,
    branch: str,
    commit: str,
    student: str,
    transcript_path: str,
) -> dict:
    return {
        "ts": to_vn_iso(timestamp),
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
        "transcript_path": transcript_path,
    }


def process_record(
    record: dict,
    file_state: dict,
    logged_ids: set[str],
    repo_root_n: str,
    repo: str,
    branch: str,
    commit: str,
    student: str,
    transcript_path: str,
    emit: bool,
) -> None:
    payload = record.get("payload") or {}
    record_type = record.get("type", "")

    if record_type == "session_meta":
        file_state["session_id"] = payload.get("id", file_state.get("session_id", ""))
        file_state["session_model"] = payload.get(
            "model", file_state.get("session_model", "")
        )
        return

    if record_type == "turn_context":
        turn_id = payload.get("turn_id", "")
        turn_cwd = payload.get("cwd", "")
        if not turn_id or not matches_repo(turn_cwd, repo_root_n):
            return
        turns = file_state.setdefault("turns", {})
        turns[turn_id] = {
            "cwd": turn_cwd,
            "model": payload.get("model", file_state.get("session_model", "")),
        }
        file_state["last_turn_id"] = turn_id
        return

    if record_type == "response_item" and payload.get("type") == "message":
        if payload.get("role") != "user":
            return
        prompt = extract_prompt(payload.get("content") or [])
        if not prompt:
            return
        turn_id = file_state.get("last_turn_id", "")
        turns = file_state.get("turns", {})
        if not turn_id or turn_id not in turns:
            return
        session_id = file_state.get("session_id", Path(transcript_path).stem)
        entry_id = f"codex-{session_id}-{turn_id}-prompt"
        if entry_id in logged_ids:
            return
        if emit:
            turn_meta = turns[turn_id]
            entry = prompt_entry(
                timestamp=record.get("timestamp", ""),
                session_id=session_id,
                turn_id=turn_id,
                model=turn_meta.get("model", file_state.get("session_model", "")),
                repo=repo or ROOT.name,
                branch=branch,
                commit=commit,
                student=student,
                prompt=prompt,
                transcript_path=transcript_path,
            )
            append_entry(entry)
            logged_ids.add(entry_id)
        return

    if record_type == "event_msg" and payload.get("type") == "task_complete":
        turn_id = payload.get("turn_id", "")
        turns = file_state.get("turns", {})
        if not turn_id or turn_id not in turns:
            return
        session_id = file_state.get("session_id", Path(transcript_path).stem)
        entry_id = f"codex-{session_id}-{turn_id}-stop"
        if entry_id in logged_ids:
            return
        if emit:
            turn_meta = turns[turn_id]
            entry = stop_entry(
                timestamp=record.get("timestamp", ""),
                session_id=session_id,
                turn_id=turn_id,
                model=turn_meta.get("model", file_state.get("session_model", "")),
                repo=repo or ROOT.name,
                branch=branch,
                commit=commit,
                student=student,
                transcript_path=transcript_path,
            )
            append_entry(entry)
            logged_ids.add(entry_id)


def initialize_file_state(
    path: Path,
    file_state: dict,
    logged_ids: set[str],
    repo_root_n: str,
    repo: str,
    branch: str,
    commit: str,
    student: str,
) -> None:
    with open(path, "r", encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line:
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            process_record(
                record=record,
                file_state=file_state,
                logged_ids=logged_ids,
                repo_root_n=repo_root_n,
                repo=repo,
                branch=branch,
                commit=commit,
                student=student,
                transcript_path=str(path),
                emit=False,
            )
        file_state["offset"] = handle.tell()


def poll_once(state: dict, logged_ids: set[str]) -> None:
    repo_root_n = normalize_path(str(ROOT))
    repo = git("git remote get-url origin").split("/")[-1].replace(".git", "")
    branch = git("git rev-parse --abbrev-ref HEAD")
    commit = git("git rev-parse --short HEAD")
    student = resolve_student()

    for path in sorted(CODEX_SESSIONS_DIR.rglob("*.jsonl")):
        key = str(path)
        file_state = state.setdefault("files", {}).setdefault(
            key, {"offset": 0, "turns": {}, "last_turn_id": ""}
        )
        if file_state.get("offset", 0) == 0:
            initialize_file_state(
                path=path,
                file_state=file_state,
                logged_ids=logged_ids,
                repo_root_n=repo_root_n,
                repo=repo,
                branch=branch,
                commit=commit,
                student=student,
            )
            continue

        current_size = path.stat().st_size
        if current_size < file_state.get("offset", 0):
            file_state["offset"] = 0
            file_state["turns"] = {}
            file_state["last_turn_id"] = ""
            initialize_file_state(
                path=path,
                file_state=file_state,
                logged_ids=logged_ids,
                repo_root_n=repo_root_n,
                repo=repo,
                branch=branch,
                commit=commit,
                student=student,
            )
            continue

        if current_size == file_state.get("offset", 0):
            continue

        with open(path, "r", encoding="utf-8") as handle:
            handle.seek(file_state.get("offset", 0))
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError:
                    continue
                process_record(
                    record=record,
                    file_state=file_state,
                    logged_ids=logged_ids,
                    repo_root_n=repo_root_n,
                    repo=repo,
                    branch=branch,
                    commit=commit,
                    student=student,
                    transcript_path=str(path),
                    emit=True,
                )
            file_state["offset"] = handle.tell()


def main() -> int:
    LOG_DIR.mkdir(exist_ok=True)
    PID_FILE.write_text(str(os.getpid()), encoding="utf-8")
    if not CODEX_SESSIONS_DIR.exists():
        print(f"[codex-watch] Missing sessions dir: {CODEX_SESSIONS_DIR}", file=sys.stderr)
        return 1

    state = load_state()
    logged_ids = read_logged_ids()

    try:
        while True:
            poll_once(state, logged_ids)
            save_state(state)
            time.sleep(POLL_SECONDS)
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
