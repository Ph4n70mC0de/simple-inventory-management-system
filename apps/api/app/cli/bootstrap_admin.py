"""Controlled one-time bootstrap CLI for the initial Administrator account."""

import argparse
import os
import sys

from fastapi import status
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import hash_password, normalize_email, validate_password_policy
from app.db.session import get_session_factory
from app.models.enums import UserRole
from app.models.user import User
from app.repositories.audit_log_repository import create_audit_log
from app.repositories.user_repository import (
    count_users_by_role,
    create_user,
    get_user_by_email,
)


def bootstrap_initial_admin(
    db: Session,
    *,
    email: str,
    full_name: str,
    password: str,
) -> User:
    """Create the initial active ADMIN user once; fail if an ADMIN or email already exists."""
    normalized_email = normalize_email(email)
    cleaned_name = full_name.strip()

    if not cleaned_name:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="INVALID_FULL_NAME",
            message="Administrator full name is required.",
        )

    if "@" not in normalized_email or len(normalized_email) < 3:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="INVALID_EMAIL",
            message="A valid administrator email address is required.",
        )

    validate_password_policy(password, field_name="password")

    if count_users_by_role(db, UserRole.ADMIN) > 0:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="ADMIN_ALREADY_EXISTS",
            message="An administrator account already exists; bootstrap is disabled.",
        )

    if get_user_by_email(db, normalized_email) is not None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="EMAIL_ALREADY_EXISTS",
            message="An account with this email already exists.",
        )

    admin_user = create_user(
        db,
        full_name=cleaned_name,
        email=normalized_email,
        password_hash=hash_password(password),
        role=UserRole.ADMIN,
        is_active=True,
        must_change_password=False,
    )
    create_audit_log(
        db,
        actor_user_id=admin_user.id,
        action="ADMIN_BOOTSTRAPPED",
        entity_type="user",
        entity_id=admin_user.id,
        details={"email": admin_user.email},
    )
    db.commit()
    db.refresh(admin_user)
    return admin_user


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Provision the initial SIMS Administrator account (one-time operation).",
    )
    parser.add_argument("--email", default=os.environ.get("SIMS_ADMIN_EMAIL", ""))
    parser.add_argument("--full-name", default=os.environ.get("SIMS_ADMIN_NAME", ""))
    parser.add_argument("--password", default=os.environ.get("SIMS_ADMIN_PASSWORD", ""))
    return parser


def main(argv: list[str] | None = None) -> int:
    """CLI entry point for initial admin provisioning."""
    parser = _build_parser()
    args = parser.parse_args(argv)

    session_factory = get_session_factory()
    with session_factory() as db:
        try:
            admin = bootstrap_initial_admin(
                db,
                email=args.email,
                full_name=args.full_name,
                password=args.password,
            )
        except AppError as exc:
            print(f"Bootstrap failed [{exc.code}]: {exc.message}", file=sys.stderr)
            return 1

    print(f"Bootstrapped initial administrator: {admin.email} ({admin.id})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
