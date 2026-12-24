"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_ROOT.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(REPO_ROOT / ".env"), str(BACKEND_ROOT / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "TN 12th English Learning API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    database_url: str = f"sqlite:///{(BACKEND_ROOT / 'dev.db').as_posix()}"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    frontend_url: str = "http://localhost:5173"

    # Supabase
    supabase_url: str | None = None
    supabase_anon_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None
    supabase_jwt_audience: str = "authenticated"
    supabase_storage_bucket: str = "textbooks"

    # Storage: auto | supabase | local
    storage_backend: str = "auto"
    local_storage_dir: str = str(BACKEND_ROOT / "storage")

    # Local development sign-in (NEVER enable in production)
    auth_dev_mode: bool = False
    dev_jwt_secret: str = "dev-only-secret-change-in-production"

    # Comma separated list of emails that are bootstrapped as administrators
    admin_emails: str = ""

    # Uploads
    max_pdf_mb: int = 100

    # OCR fallback: none | tesseract | http
    ocr_provider: str = "none"
    ocr_api_url: str | None = None
    ocr_api_key: str | None = None
    ocr_min_chars_per_page: int = 40

    # AI provider: none | fixture | openai | anthropic | gemini
    ai_provider: str = "none"
    ai_api_key: str | None = None
    ai_model: str | None = None
    ai_base_url: str | None = None
    ai_timeout_seconds: int = 90

    job_max_attempts: int = 3

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_database_url(cls, value):
        if not isinstance(value, str):
            return value
        cleaned = value.strip().lstrip("=").strip().strip('"').strip("'")
        if not cleaned or cleaned.startswith("sqlite"):
            return cleaned
        parsed = urlparse(cleaned)
        if parsed.scheme in {"postgres", "postgresql"}:
            qs = parse_qs(parsed.query, keep_blank_values=True)
            qs.pop("supa", None)
            return urlunparse(
                (
                    "postgresql+psycopg",
                    parsed.netloc,
                    parsed.path,
                    parsed.params,
                    urlencode(qs, doseq=True),
                    parsed.fragment,
                )
            )
        return cleaned

    @field_validator("supabase_url", "ai_base_url", "ocr_api_url", mode="before")
    @classmethod
    def _strip_trailing_slash(cls, value):
        if isinstance(value, str):
            value = value.strip().rstrip("/")
            return value or None
        return value

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        if self.frontend_url and self.frontend_url not in origins:
            origins.append(self.frontend_url)
        return origins

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() in {"production", "prod"}

    @property
    def dev_auth_enabled(self) -> bool:
        return self.auth_dev_mode and not self.is_production

    @property
    def resolved_storage_backend(self) -> str:
        if self.storage_backend != "auto":
            return self.storage_backend
        if self.supabase_url and self.supabase_service_role_key:
            return "supabase"
        return "local"

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    @property
    def max_pdf_bytes(self) -> int:
        return self.max_pdf_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
