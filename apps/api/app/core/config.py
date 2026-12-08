"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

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

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
