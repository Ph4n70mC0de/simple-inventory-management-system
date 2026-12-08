"""Pytest fixtures enforcing isolated PostgreSQL test database parity."""

import os
from collections.abc import Callable, Generator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.rate_limit import login_rate_limiter
from app.core.security import hash_password, normalize_email
from app.db.session import create_db_engine, get_db
from app.main import app
from app.models.enums import UserRole
from app.models.user import User
from app.repositories.user_repository import create_user


def validate_test_database_url(database_url: str) -> str:
    """Ensure automated backend tests run strictly against PostgreSQL (never SQLite)."""
    parsed = make_url(database_url)
    if not parsed.drivername.startswith("postgresql"):
        raise RuntimeError(
            "Automated tests must use PostgreSQL (SQLite is prohibited). "
            f"Got driver: {parsed.drivername!r}"
        )
    return database_url


@pytest.fixture(scope="session")
def test_database_url() -> str:
    """Resolve and validate the isolated PostgreSQL test database URL."""
    url = os.environ.get("TEST_DATABASE_URL") or get_settings().test_database_url
    return validate_test_database_url(url)


@pytest.fixture(scope="session")
def migrated_test_db(test_database_url: str) -> Generator[None]:
    """Run Alembic migrations once against the isolated PostgreSQL test database."""
    api_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(api_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(api_dir / "migrations"))

    previous_database_url = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = test_database_url
    try:
        command.upgrade(alembic_cfg, "head")
        yield
    finally:
        if previous_database_url is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = previous_database_url


@pytest.fixture(scope="session")
def test_engine(test_database_url: str, migrated_test_db: None) -> Generator[Engine]:
    """Create a session-scoped SQLAlchemy engine for the isolated test PostgreSQL DB."""
    engine = create_db_engine(test_database_url)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture()
def db_session(test_engine: Engine) -> Generator[Session]:
    """Provide a clean PostgreSQL session per test and truncate tables afterward."""
    login_rate_limiter.reset()
    testing_session_local = sessionmaker(
        bind=test_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    session = testing_session_local()
    try:
        yield session
    finally:
        session.rollback()
        session.close()
        with test_engine.begin() as conn:
            conn.execute(
                text(
                    "TRUNCATE TABLE audit_logs, stock_transactions, "
                    "user_sessions, products, users RESTART IDENTITY CASCADE"
                )
            )
        login_rate_limiter.reset()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient]:
    """Provide a FastAPI TestClient wired to the isolated test PostgreSQL session."""

    def override_get_db() -> Generator[Session]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()


@pytest.fixture()
def user_factory(db_session: Session) -> Callable[..., User]:
    """Create and commit a user account in the isolated test PostgreSQL database."""

    def _create_user(
        *,
        email: str,
        full_name: str = "Test User",
        password: str = "ValidPass123!",
        role: UserRole = UserRole.INVENTORY_STAFF,
        is_active: bool = True,
        must_change_password: bool = False,
    ) -> User:
        user = create_user(
            db_session,
            full_name=full_name,
            email=normalize_email(email),
            password_hash=hash_password(password),
            role=role,
            is_active=is_active,
            must_change_password=must_change_password,
        )
        db_session.commit()
        db_session.refresh(user)
        return user

    return _create_user
