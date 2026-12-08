"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

_ROOT_ENV = Path(__file__).resolve().parents[4] / ".env"
_API_ENV = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Typed runtime configuration for the SIMS API."""

    model_config = SettingsConfigDict(
        env_file=(str(_ROOT_ENV), str(_API_ENV)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    database_url: str = "postgresql+psycopg://sims:sims_dev_password@127.0.0.1:5433/sims_dev"
    test_database_url: str = "postgresql+psycopg://sims:sims_test_password@127.0.0.1:5434/sims_test"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    session_secret: str = "replace-with-local-dev-session-secret"
    csrf_secret: str = "replace-with-local-dev-csrf-secret"
    log_level: str = "INFO"

    session_cookie_name: str = "sims_session"
    csrf_cookie_name: str = "sims_csrf"
    session_ttl_hours: int = 12
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    login_rate_limit_max_attempts: int = 10
    login_rate_limit_window_seconds: int = 300

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def cookie_secure(self) -> bool:
        """Enable Secure cookie flag outside local development/test HTTP environments."""
        return self.app_env.lower() not in {"development", "test", "local"}


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
