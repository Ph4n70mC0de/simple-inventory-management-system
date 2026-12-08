"""Pydantic schemas for administrator-only user management endpoints."""

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import UserRole


def _validate_non_blank_name(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("Full name cannot be blank.")
    return cleaned


class UserCreateRequest(BaseModel):
    """Payload for POST /api/v1/users."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=150)
    email: str = Field(min_length=3, max_length=255)
    role: UserRole = UserRole.INVENTORY_STAFF
    temporary_password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        return _validate_non_blank_name(value)

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if " " in cleaned or "@" not in cleaned:
            raise ValueError("Provide a valid email address.")
        local, _, domain = cleaned.partition("@")
        if not local or not domain or "." not in domain:
            raise ValueError("Provide a valid email address.")
        return cleaned


class UserUpdateRequest(BaseModel):
    """Payload for PATCH /api/v1/users/{user_id}."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    role: UserRole | None = None
    is_active: bool | None = None
    temporary_password: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def normalize_optional_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_non_blank_name(value)
