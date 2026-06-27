from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]
ROOT_ENV_FILE = ROOT_DIR / ".env"


class Settings(BaseSettings):
    supabase_project_ref: str = ""
    supabase_url: str = ""
    supabase_db_url: str = ""
    supabase_service_role_key: str = ""
    jwt_secret: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 10080
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    storage_endpoint: str = ""
    storage_public_url: str = ""
    storage_access_key: str = ""
    storage_secret_key: str = ""
    storage_bucket: str = "buddy-study-assets"
    storage_secure: bool = False
    storage_region: str = "us-east-1"
    storage_max_upload_mb: int = 5
    newsfeed_allowed_hosts: str = "feeds.bbci.co.uk,feeds.npr.org"
    newsfeed_cache_max_items: int = 24
    newsfeed_cache_ttl_minutes: int = 20
    newsfeed_request_timeout_seconds: int = 8
    postgres_pool_max_size: int = 8
    postgres_connect_timeout_seconds: int = 3
    environment: str = "development"
    mistral_api_key: str = ""
    mistral_model: str = "mistral-small-latest"
    mistral_api_base: str = "https://api.mistral.ai"
    vite_enable_web_push: bool = True
    vite_enable_notification_test: bool = False
    vite_web_push_public_key: str = ""
    web_push_enabled: bool = False
    web_push_vapid_public_key: str = ""
    web_push_vapid_private_key: str = ""
    web_push_vapid_subject: str = "mailto:team@example.com"
    notification_worker_poll_seconds: int = 10
    notification_worker_batch_size: int = 50
    notification_worker_embedded_enabled: bool = True
    notification_max_attempts: int = 5
    notification_max_lateness_seconds: int = 1800
    web_push_ttl_seconds: int = 3600
    notification_test_cooldown_seconds: int = 60
    enable_notification_test_endpoint: bool = False
    max_study_reminders_per_user: int = 12
    email_notifications_enabled: bool = False
    frontend_base_url: str = "http://localhost:5173"
    backend_public_url: str = "http://localhost:8000"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = "Study Buddy"
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False
    smtp_timeout_seconds: int = 10
    otp_expires_minutes: int = 5
    otp_resend_cooldown_seconds: int = 60
    otp_max_attempts: int = 5
    otp_max_sends_per_15_minutes: int = 5
    otp_pepper: str = "change-me-otp-pepper"
    buddy_voice_enabled: bool = False
    buddy_voice_base_url: str = "http://127.0.0.1:9880"
    buddy_voice_timeout_seconds: int = 180
    buddy_voice_cache_dir: str = ".cache/buddy_voice"
    buddy_voice_output_format: str = "wav"
    buddy_voice_text_lang: str = "vi"
    buddy_voice_prompt_lang: str = "vi"
    buddy_voice_speed_factor: float = 1.0
    buddy_voice_female_ref_audio_path: str = ""
    buddy_voice_female_prompt_text: str = ""
    buddy_voice_male_ref_audio_path: str = ""
    buddy_voice_male_prompt_text: str = ""

    model_config = SettingsConfigDict(env_file=str(ROOT_ENV_FILE), env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return origins or ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]

    @property
    def storage_enabled(self) -> bool:
        return bool(self.storage_endpoint and self.storage_access_key and self.storage_secret_key)

    @property
    def newsfeed_allowed_hosts_list(self) -> list[str]:
        return [host.strip().lower() for host in self.newsfeed_allowed_hosts.split(",") if host.strip()]

    @property
    def supabase_enabled(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    @property
    def postgres_enabled(self) -> bool:
        return bool(self.supabase_db_url)

    @property
    def buddy_voice_cache_path(self) -> Path:
        cache_dir = Path(self.buddy_voice_cache_dir)
        if cache_dir.is_absolute():
            return cache_dir
        return ROOT_DIR / cache_dir


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
