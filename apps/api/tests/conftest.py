"""Pytest fixtures enforcing isolated PostgreSQL test database parity."""

import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.db.session import create_db_engine, get_db
from app.main import app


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
def test_engine(test_database_url: str) -> Generator[Engine]:
    """Create a session-scoped SQLAlchemy engine for the isolated test PostgreSQL DB."""
    engine = create_db_engine(test_database_url)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture()
def db_session(test_engine: Engine) -> Generator[Session]:
    """Provide an isolated database session per test."""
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
