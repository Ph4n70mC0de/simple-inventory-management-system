"""Phase 1 smoke tests for health check, error envelope, and PostgreSQL test parity."""

import pytest
from fastapi.testclient import TestClient

from tests.conftest import validate_test_database_url


def test_health_endpoint_returns_ok_with_postgres(client: TestClient) -> None:
    """Verify /api/v1/health connects to PostgreSQL and attaches X-Request-ID."""
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}
    assert response.headers.get("X-Request-ID")


def test_not_found_uses_standard_error_envelope(client: TestClient) -> None:
    """Verify unknown routes return the standard error schema with request_id."""
    response = client.get("/api/v1/does-not-exist", headers={"X-Request-ID": "req-test-404"})

    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["request_id"] == "req-test-404"
    assert isinstance(body["error"]["message"], str)
    assert body["error"]["details"] == {}


def test_sqlite_is_rejected_for_automated_tests() -> None:
    """Ensure SQLite URLs are blocked by test database validation."""
    with pytest.raises(RuntimeError, match="SQLite is prohibited"):
        validate_test_database_url("sqlite:///test.db")
