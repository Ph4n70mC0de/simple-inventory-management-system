"""Integration tests for cookie-session auth, CSRF, rate limiting, RBAC, and bootstrap."""

from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.cli.bootstrap_admin import bootstrap_initial_admin
from app.core.config import get_settings
from app.core.errors import AppError
from app.models.audit_log import AuditLog
from app.models.enums import UserRole
from app.models.user import User
from app.models.user_session import UserSession


def test_login_sets_httponly_cookie_and_hashes_tokens_in_db(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Valid login stores hashed session/CSRF tokens and sets HttpOnly session cookie."""
    user = user_factory(
        email="Admin@SIMS.local",
        full_name="Ada Admin",
        password="StrongPassword123!",
        role=UserRole.ADMIN,
    )

    res = client.post(
        "/api/v1/auth/login",
        json={"email": "  ADMIN@sims.local ", "password": "StrongPassword123!"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["email"] == "admin@sims.local"
    assert body["role"] == "ADMIN"
    assert "password_hash" not in body

    raw_session = client.cookies.get("sims_session")
    raw_csrf = client.cookies.get("sims_csrf")
    assert raw_session
    assert raw_csrf

    set_cookie_headers = res.headers.get_list("set-cookie")
    session_cookie_header = next(h for h in set_cookie_headers if h.startswith("sims_session="))
    assert "HttpOnly" in session_cookie_header

    stored_session = db_session.scalar(
        select(UserSession).where(UserSession.user_id == user.id),
    )
    assert stored_session is not None
    assert stored_session.token_hash != raw_session
    assert stored_session.csrf_token_hash != raw_csrf

    me_res = client.get("/api/v1/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["id"] == str(user.id)


def test_invalid_credentials_and_inactive_users_return_generic_401(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """Missing user, wrong password, and inactive user return identical generic 401 errors."""
    user_factory(email="active@sims.local", password="CorrectPassword1!")
    user_factory(email="inactive@sims.local", password="CorrectPassword1!", is_active=False)

    unknown = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@sims.local", "password": "WrongPassword1!"},
    )
    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "active@sims.local", "password": "WrongPassword1!"},
    )
    inactive = client.post(
        "/api/v1/auth/login",
        json={"email": "inactive@sims.local", "password": "CorrectPassword1!"},
    )

    for response in (unknown, wrong_pw, inactive):
        assert response.status_code == 401
        err = response.json()["error"]
        assert err["code"] == "INVALID_CREDENTIALS"
        assert err["message"] == "Invalid email or password."


def test_deactivated_user_loses_access_immediately(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Deactivating a logged-in user immediately invalidates subsequent API requests."""
    user = user_factory(email="staff@sims.local", password="StaffPassword1!")

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "staff@sims.local", "password": "StaffPassword1!"},
    )
    assert login_res.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 200

    db_user = db_session.get(User, user.id)
    assert db_user is not None
    db_user.is_active = False
    db_session.commit()

    next_res = client.get("/api/v1/auth/me")
    assert next_res.status_code == 401
    assert next_res.json()["error"]["code"] == "UNAUTHORIZED"


def test_login_rate_limiting_returns_429(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """Repeated failed logins trigger 429 RATE_LIMIT_EXCEEDED."""
    user_factory(email="victim@sims.local", password="CorrectPassword1!")
    max_attempts = get_settings().login_rate_limit_max_attempts

    for _ in range(max_attempts):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "victim@sims.local", "password": "WrongPassword!"},
        )
        assert res.status_code == 401

    throttled = client.post(
        "/api/v1/auth/login",
        json={"email": "victim@sims.local", "password": "CorrectPassword1!"},
    )
    assert throttled.status_code == 429
    assert throttled.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


def test_logout_and_csrf_protection(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """Mutations require X-CSRF-Token; logout revokes session server-side."""
    user_factory(email="staff-csrf@sims.local", password="StaffPassword1!")

    client.post(
        "/api/v1/auth/login",
        json={"email": "staff-csrf@sims.local", "password": "StaffPassword1!"},
    )
    csrf_token = client.cookies.get("sims_csrf")
    assert csrf_token

    no_csrf = client.post("/api/v1/auth/logout")
    assert no_csrf.status_code == 403
    assert no_csrf.json()["error"]["code"] == "CSRF_VALIDATION_FAILED"

    bad_csrf = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": "wrong-token"})
    assert bad_csrf.status_code == 403
    assert bad_csrf.json()["error"]["code"] == "CSRF_VALIDATION_FAILED"

    ok_logout = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf_token})
    assert ok_logout.status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401


def test_must_change_password_enforcement_and_rotation(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Accounts flagged must_change_password are blocked from app routes until rotated."""
    user = user_factory(
        email="newadmin@sims.local",
        password="TempPassword1!",
        role=UserRole.ADMIN,
        must_change_password=True,
    )

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "newadmin@sims.local", "password": "TempPassword1!"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["must_change_password"] is True

    csrf_token = client.cookies.get("sims_csrf")
    assert csrf_token

    blocked = client.get("/api/v1/users")
    assert blocked.status_code == 403
    assert blocked.json()["error"]["code"] == "PASSWORD_CHANGE_REQUIRED"

    rotate_res = client.post(
        "/api/v1/auth/change-password",
        headers={"X-CSRF-Token": csrf_token},
        json={
            "current_password": "TempPassword1!",
            "new_password": "RotatedPassword99!",
        },
    )
    assert rotate_res.status_code == 200
    assert rotate_res.json()["must_change_password"] is False

    allowed = client.get("/api/v1/users")
    assert allowed.status_code == 200

    audit_entry = db_session.scalar(
        select(AuditLog).where(
            AuditLog.entity_id == user.id,
            AuditLog.action == "PASSWORD_CHANGED",
        )
    )
    assert audit_entry is not None


def test_rbac_protects_admin_users_endpoint(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """Anonymous callers get 401, INVENTORY_STAFF gets 403, and ADMIN gets 200 on /users."""
    assert client.get("/api/v1/users").status_code == 401

    user_factory(
        email="staff-rbac@sims.local", password="StaffPassword1!", role=UserRole.INVENTORY_STAFF
    )
    user_factory(email="admin-rbac@sims.local", password="AdminPassword1!", role=UserRole.ADMIN)

    client.post(
        "/api/v1/auth/login",
        json={"email": "staff-rbac@sims.local", "password": "StaffPassword1!"},
    )
    staff_res = client.get("/api/v1/users")
    assert staff_res.status_code == 403
    assert staff_res.json()["error"]["code"] == "FORBIDDEN"

    staff_csrf = client.cookies.get("sims_csrf")
    assert staff_csrf
    client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": staff_csrf})

    client.post(
        "/api/v1/auth/login",
        json={"email": "admin-rbac@sims.local", "password": "AdminPassword1!"},
    )
    admin_res = client.get("/api/v1/users")
    assert admin_res.status_code == 200
    assert admin_res.json()["total"] == 2


def test_bootstrap_initial_admin_is_one_time_and_audited(db_session: Session) -> None:
    """Bootstrap creates initial ADMIN, writes audit log, and blocks a second bootstrap."""
    admin = bootstrap_initial_admin(
        db_session,
        email="FirstAdmin@SIMS.local",
        full_name="Initial Admin",
        password="BootstrapPassword1!",
    )
    assert admin.email == "firstadmin@sims.local"
    assert admin.role == UserRole.ADMIN.value
    assert admin.must_change_password is False

    audit = db_session.scalar(
        select(AuditLog).where(
            AuditLog.entity_id == admin.id,
            AuditLog.action == "ADMIN_BOOTSTRAPPED",
        )
    )
    assert audit is not None

    with pytest.raises(AppError) as exc_info:
        bootstrap_initial_admin(
            db_session,
            email="second@sims.local",
            full_name="Second Admin",
            password="BootstrapPassword2!",
        )
    assert exc_info.value.status_code == 409
    assert exc_info.value.code == "ADMIN_ALREADY_EXISTS"
