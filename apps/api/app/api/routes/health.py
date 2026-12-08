"""Health and readiness check endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.session import check_db_connection, get_db

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    """API and database readiness payload."""

    status: str
    database: str


@router.get("/health", response_model=HealthResponse)
def read_health(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> HealthResponse:
    """Verify API availability and PostgreSQL connectivity."""
    if check_db_connection(db):
        return HealthResponse(status="ok", database="ok")

    response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return HealthResponse(status="degraded", database="unavailable")
