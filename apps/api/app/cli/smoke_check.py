"""Read-only production & staging deployment smoke-check CLI (Section 17.5)."""

import argparse
import json
import sys
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class SmokeResponse:
    """Normalized HTTP response used by deployment smoke checks."""

    status_code: int
    headers: dict[str, str]
    body_text: str


Requester = Callable[[str], SmokeResponse]


def _default_requester(url: str) -> SmokeResponse:
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
            headers = {k.lower(): v for k, v in resp.headers.items()}
            return SmokeResponse(
                status_code=int(resp.status),
                headers=headers,
                body_text=resp.read().decode("utf-8", errors="replace"),
            )
    except urllib.error.HTTPError as exc:
        headers = {k.lower(): v for k, v in exc.headers.items()}
        body = exc.read().decode("utf-8", errors="replace")
        return SmokeResponse(status_code=int(exc.code), headers=headers, body_text=body)


def _normalize_headers(headers: dict[str, str]) -> dict[str, str]:
    return {k.lower(): v for k, v in headers.items()}


def run_smoke_checks(
    base_url: str,
    *,
    requester: Requester | None = None,
) -> list[str]:
    """Execute read-only smoke checks against a deployed SIMS API origin."""
    trimmed = base_url.strip().rstrip("/")
    if not trimmed.startswith(("http://", "https://")):
        raise ValueError("Base URL must start with http:// or https://.")

    fetch = requester or _default_requester
    results: list[str] = []

    # 1. Health endpoint + security headers
    health_res = fetch(f"{trimmed}/api/v1/health")
    health_headers = _normalize_headers(health_res.headers)
    if health_res.status_code != 200:
        raise RuntimeError(f"/api/v1/health returned HTTP {health_res.status_code}, expected 200.")

    try:
        health_json = json.loads(health_res.body_text)
    except json.JSONDecodeError as exc:
        raise RuntimeError("/api/v1/health did not return valid JSON.") from exc

    if health_json != {"status": "ok", "database": "ok"}:
        raise RuntimeError(f"Unexpected /api/v1/health payload: {health_json!r}")

    required_headers = {
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
        "cache-control": "no-store",
    }
    for header_name, expected_val in required_headers.items():
        actual_val = health_headers.get(header_name)
        if actual_val != expected_val:
            raise RuntimeError(
                f"Header {header_name!r} expected {expected_val!r}, got {actual_val!r}."
            )
    if not health_headers.get("x-request-id"):
        raise RuntimeError("Missing X-Request-ID correlation header on /api/v1/health.")

    if trimmed.startswith("https://") and "max-age=" not in health_headers.get(
        "strict-transport-security", ""
    ):
        raise RuntimeError("Missing Strict-Transport-Security header on HTTPS origin.")

    results.append("PASS GET /api/v1/health (200 OK, PostgreSQL ready, security headers present)")

    # 2. Anonymous /auth/me check (must enforce 401 with standard error envelope)
    me_res = fetch(f"{trimmed}/api/v1/auth/me")
    if me_res.status_code != 401:
        raise RuntimeError(
            f"Anonymous GET /api/v1/auth/me returned {me_res.status_code}, expected 401."
        )
    try:
        me_json = json.loads(me_res.body_text)
    except json.JSONDecodeError as exc:
        raise RuntimeError("Anonymous /api/v1/auth/me did not return JSON error.") from exc
    if "error" not in me_json or not isinstance(me_json["error"].get("code"), str):
        raise RuntimeError(f"Unexpected /api/v1/auth/me error envelope: {me_json!r}")
    results.append("PASS GET /api/v1/auth/me (401 UNAUTHORIZED enforced anonymously)")

    # 3. Anonymous /users check (must enforce 401)
    users_res = fetch(f"{trimmed}/api/v1/users")
    if users_res.status_code != 401:
        raise RuntimeError(
            f"Anonymous GET /api/v1/users returned {users_res.status_code}, expected 401."
        )
    results.append("PASS GET /api/v1/users (401 UNAUTHORIZED enforced anonymously)")

    return results


def main(argv: list[str] | None = None) -> int:
    """CLI entry point for non-destructive deployment smoke checks."""
    parser = argparse.ArgumentParser(
        description="Run non-destructive Section 17.5 API smoke checks against a deployed URL.",
    )
    parser.add_argument(
        "--base-url",
        required=True,
        help="Target SIMS API origin, e.g. https://api.sims.example.com",
    )
    args = parser.parse_args(argv)

    try:
        checks = run_smoke_checks(args.base_url)
    except (ValueError, RuntimeError, urllib.error.URLError) as exc:
        print(f"SMOKE CHECK FAILED: {exc}", file=sys.stderr)
        return 1

    for line in checks:
        print(line)
    print(f"All {len(checks)} read-only deployment smoke checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
