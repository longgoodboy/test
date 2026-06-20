from fastapi import APIRouter
from fastapi.responses import FileResponse

from backend.buddy_voice import service
from backend.buddy_voice.schemas import BuddyVoiceSynthesizePayload
from backend.core.errors import ok

router = APIRouter(prefix="/buddy-voice", tags=["buddy-voice"])


@router.get("/status")
def buddy_voice_status():
    return ok(service.get_status())


@router.post("/synthesize")
def buddy_voice_synthesize(payload: BuddyVoiceSynthesizePayload):
    return ok(service.synthesize(payload.profile, payload.text, payload.speedFactor))


@router.get("/audio/{filename}")
def buddy_voice_audio(filename: str):
    audio_file = service.resolve_audio_file(filename)
    return FileResponse(audio_file, media_type=f"audio/{audio_file.suffix.lstrip('.')}")
