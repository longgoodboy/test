from __future__ import annotations

import hashlib
import json
from pathlib import Path
from urllib import error, request

from fastapi import HTTPException

from backend.core.config import settings

SUPPORTED_AUDIO_FORMATS = {"wav", "mp3", "ogg", "aac"}
PROFILE_LABELS = {
    "buddy_female": "Buddy Female",
    "buddy_male": "Buddy Male",
}


def _resolve_profile_config(profile: str) -> dict[str, str]:
    if profile == "buddy_female":
        ref_audio_path = settings.buddy_voice_female_ref_audio_path.strip()
        prompt_text = settings.buddy_voice_female_prompt_text.strip()
    elif profile == "buddy_male":
        ref_audio_path = settings.buddy_voice_male_ref_audio_path.strip()
        prompt_text = settings.buddy_voice_male_prompt_text.strip()
    else:
        raise HTTPException(status_code=400, detail="Unsupported buddy voice profile.")

    return {
        "label": PROFILE_LABELS.get(profile, profile),
        "prompt_text": prompt_text,
        "ref_audio_path": ref_audio_path,
    }


def _validate_ready(profile: str | None = None) -> None:
    if not settings.buddy_voice_enabled:
        raise HTTPException(status_code=503, detail="GPT-SoVITS buddy voice is disabled in environment settings.")

    output_format = settings.buddy_voice_output_format.lower().strip()
    if output_format not in SUPPORTED_AUDIO_FORMATS:
        raise HTTPException(status_code=500, detail="Unsupported buddy voice output format in environment settings.")

    profiles_to_check = [profile] if profile else ["buddy_female", "buddy_male"]
    missing: list[str] = []

    for profile_key in profiles_to_check:
        config = _resolve_profile_config(profile_key)
        if not config["ref_audio_path"]:
            missing.append(f"{profile_key}: missing ref audio path")
        elif not Path(config["ref_audio_path"]).exists():
            missing.append(f"{profile_key}: ref audio path not found")

    if missing:
        raise HTTPException(
            status_code=503,
            detail={
                "message": "GPT-SoVITS buddy voice is not ready.",
                "missing": missing,
            },
        )


def get_status() -> dict[str, object]:
    output_format = settings.buddy_voice_output_format.lower().strip()
    profiles: dict[str, dict[str, object]] = {}
    issues: list[str] = []

    for profile_key in ["buddy_female", "buddy_male"]:
        config = _resolve_profile_config(profile_key)
        ref_path = config["ref_audio_path"]
        has_ref = bool(ref_path)
        ref_exists = Path(ref_path).exists() if has_ref else False
        has_prompt = bool(config["prompt_text"])
        profiles[profile_key] = {
            "label": config["label"],
            "hasPromptText": has_prompt,
            "hasReferenceAudio": has_ref,
            "referenceAudioExists": ref_exists,
        }
        if not has_ref:
            issues.append(f"{profile_key} missing ref audio path")
        elif not ref_exists:
            issues.append(f"{profile_key} ref audio path not found")

    if output_format not in SUPPORTED_AUDIO_FORMATS:
        issues.append("unsupported output format")

    enabled = settings.buddy_voice_enabled
    ready = enabled and not issues
    if not enabled:
        message = "GPT-SoVITS buddy voice is disabled in environment settings."
    elif issues:
        message = "GPT-SoVITS buddy voice is not ready yet."
    else:
        message = "GPT-SoVITS buddy voice is ready."

    return {
        "baseUrl": settings.buddy_voice_base_url.rstrip("/"),
        "cacheDir": str(settings.buddy_voice_cache_path),
        "enabled": enabled,
        "message": message,
        "profiles": profiles,
        "provider": "gpt-sovits",
        "ready": ready,
    }


def _build_cache_key(profile: str, text: str, speed_factor: float) -> str:
    payload = {
        "output_format": settings.buddy_voice_output_format.lower().strip(),
        "profile": profile,
        "prompt_lang": settings.buddy_voice_prompt_lang,
        "prompt_text": _resolve_profile_config(profile)["prompt_text"],
        "ref_audio_path": _resolve_profile_config(profile)["ref_audio_path"],
        "speed_factor": round(speed_factor, 4),
        "text": text.strip(),
        "text_lang": settings.buddy_voice_text_lang,
    }
    return hashlib.sha256(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:24]


def _cache_file_path(cache_key: str) -> Path:
    output_format = settings.buddy_voice_output_format.lower().strip()
    return settings.buddy_voice_cache_path / f"{cache_key}.{output_format}"


def _audio_url(filename: str) -> str:
    return f"/buddy-voice/audio/{filename}"


def synthesize(profile: str, text: str, speed_factor: float | None = None) -> dict[str, object]:
    _validate_ready(profile)
    normalized_text = text.strip()
    if not normalized_text:
        raise HTTPException(status_code=422, detail="Buddy voice text must not be empty.")

    resolved_speed_factor = speed_factor or settings.buddy_voice_speed_factor
    cache_key = _build_cache_key(profile, normalized_text, resolved_speed_factor)
    cache_path = _cache_file_path(cache_key)
    cache_path.parent.mkdir(parents=True, exist_ok=True)

    if cache_path.exists():
        return {
            "audioUrl": _audio_url(cache_path.name),
            "cached": True,
            "filename": cache_path.name,
            "profile": profile,
        }

    profile_config = _resolve_profile_config(profile)
    body = {
        "media_type": settings.buddy_voice_output_format.lower().strip(),
        "prompt_lang": settings.buddy_voice_prompt_lang,
        "prompt_text": profile_config["prompt_text"],
        "ref_audio_path": profile_config["ref_audio_path"],
        "speed_factor": resolved_speed_factor,
        "text": normalized_text,
        "text_lang": settings.buddy_voice_text_lang,
    }

    req = request.Request(
        url=f"{settings.buddy_voice_base_url.rstrip('/')}/tts",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=settings.buddy_voice_timeout_seconds) as response:
            audio_bytes = response.read()
    except error.HTTPError as exc:
        error_body = exc.read().decode("utf-8", errors="ignore")
        raise HTTPException(
            status_code=502,
            detail={
                "message": "GPT-SoVITS returned an error while generating buddy voice.",
                "providerStatus": exc.code,
                "providerResponse": error_body[:500],
            },
        ) from exc
    except error.URLError as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "message": "Cannot reach GPT-SoVITS service.",
                "reason": str(exc.reason),
            },
        ) from exc

    if not audio_bytes:
        raise HTTPException(status_code=502, detail="GPT-SoVITS returned empty audio.")

    cache_path.write_bytes(audio_bytes)
    return {
        "audioUrl": _audio_url(cache_path.name),
        "cached": False,
        "filename": cache_path.name,
        "profile": profile,
    }


def resolve_audio_file(filename: str) -> Path:
    cache_root = settings.buddy_voice_cache_path.resolve()
    candidate = (settings.buddy_voice_cache_path / filename).resolve()
    if cache_root not in candidate.parents or not candidate.is_file():
        raise HTTPException(status_code=404, detail="Buddy voice audio file not found.")
    return candidate
