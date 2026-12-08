"""Argon2id password hashing, HMAC token hashing, and credential normalization."""

import hashlib
import hmac
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import status

from app.core.errors import AppError

_PASSWORD_HASHER = PasswordHasher()
_DUMMY_PASSWORD_HASH = _PASSWORD_HASHER.hash("sims-dummy-constant-time-check")

MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 128


def normalize_email(email: str) -> str:
    """Normalize an email address for case-insensitive uniqueness and lookup."""
    return email.strip().lower()


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _PASSWORD_HASHER.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored Argon2id hash."""
    try:
        return _PASSWORD_HASHER.verify(password_hash, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def verify_dummy_password(plain_password: str) -> None:
    """Run a constant-work Argon2id verification to reduce timing differences on missing users."""
    verify_password(plain_password, _DUMMY_PASSWORD_HASH)


def validate_password_policy(password: str, *, field_name: str = "password") -> str:
    """Validate password length and non-whitespace rules."""
    if not password or not password.strip():
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="INVALID_PASSWORD",
            message="Password cannot be empty or whitespace only.",
            details={"field": field_name},
        )
    if len(password) < MIN_PASSWORD_LENGTH or len(password) > MAX_PASSWORD_LENGTH:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="INVALID_PASSWORD",
            message=(
                f"Password must be between {MIN_PASSWORD_LENGTH} "
                f"and {MAX_PASSWORD_LENGTH} characters."
            ),
            details={"field": field_name},
        )
    return password


def generate_token() -> str:
    """Generate a cryptographically random URL-safe token."""
    return secrets.token_urlsafe(32)


def hash_token(raw_token: str, secret: str) -> str:
    """Compute an HMAC-SHA256 hex digest so raw session/CSRF tokens are never persisted."""
    return hmac.new(
        secret.encode("utf-8"),
        raw_token.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def constant_time_equals(left: str, right: str) -> bool:
    """Compare two strings in constant time."""
    return hmac.compare_digest(left.encode("utf-8"), right.encode("utf-8"))
