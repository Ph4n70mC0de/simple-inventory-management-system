"""Tests for the non-destructive Section 17.5 production smoke-check CLI."""

from fastapi.testclient import TestClient

from app.cli.smoke_check import Requester, SmokeResponse, main, run_smoke_checks


def _client_requester(
    client: TestClient,
    *,
    extra_headers: dict[str, str] | None = None,
    override_health_body: str | None = None,
) -> Requester:
    def _request(url: str) -> SmokeResponse:
        path = url.split("://", 1)[1].split("/", 1)[1]
        res = client.get(f"/{path}")
        headers = dict(res.headers)
        if extra_headers:
            headers.update(extra_headers)
        body = (
            override_health_body
            if override_health_body is not None and path == "api/v1/health"
            else res.text
        )
        return SmokeResponse(status_code=res.status_code, headers=headers, body_text=body)

    return _request


def test_smoke_check_passes_against_live_fastapi_app(client: TestClient) -> None:
    """Read-only smoke check passes against the PostgreSQL-backed FastAPI app."""
    results = run_smoke_checks("http://127.0.0.1:8000", requester=_client_requester(client))
    assert len(results) == 3
    assert all(line.startswith("PASS ") for line in results)


def test_smoke_check_enforces_hsts_on_https_and_healthy_db(client: TestClient) -> None:
    """HTTPS origins require Strict-Transport-Security and healthy database status."""
    # Missing HSTS on https:// fails cleanly
    try:
        run_smoke_checks("https://api.sims.example.com", requester=_client_requester(client))
    except RuntimeError as exc:
        assert "Strict-Transport-Security" in str(exc)
    else:
        raise AssertionError("Expected missing Strict-Transport-Security to fail.")

    # Present HSTS passes cleanly
    ok = run_smoke_checks(
        "https://api.sims.example.com",
        requester=_client_requester(
            client,
            extra_headers={"Strict-Transport-Security": "max-age=31536000; includeSubDomains"},
        ),
    )
    assert len(ok) == 3

    # Degraded DB health payload fails cleanly
    try:
        run_smoke_checks(
            "http://127.0.0.1:8000",
            requester=_client_requester(
                client,
                override_health_body='{"status":"degraded","database":"error"}',
            ),
        )
    except RuntimeError as exc:
        assert "Unexpected /api/v1/health payload" in str(exc)
    else:
        raise AssertionError("Expected degraded health check payload to fail.")


def test_smoke_check_main_rejects_invalid_scheme() -> None:
    """CLI main returns exit code 1 when passed a non-HTTP URL."""
    assert main(["--base-url", "ftp://invalid.example.com"]) == 1
