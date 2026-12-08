"""Prepare the isolated PostgreSQL test database for Playwright E2E runs."""

import os
import sys

from sqlalchemy import text
from sqlalchemy.engine import make_url

from app.core.config import get_settings
from app.core.security import hash_password, normalize_email
from app.db.session import create_db_engine
from app.models.enums import UserRole
from app.models.user import User


def main() -> int:
    """Truncate test tables and seed the single E2E administrator account."""
    allow_flag = os.environ.get("SIMS_ALLOW_E2E_RESET") == "1"
    app_env = os.environ.get("APP_ENV", "").lower()
    if app_env != "test" and not allow_flag:
        print(
            "Refusing E2E database reset unless APP_ENV=test or SIMS_ALLOW_E2E_RESET=1.",
            file=sys.stderr,
        )
        return 1

    settings = get_settings()
    target_url = os.environ.get("TEST_DATABASE_URL") or settings.test_database_url
    parsed = make_url(target_url)
    if not parsed.drivername.startswith("postgresql") or parsed.database != "sims_test":
        print(
            f"Refusing E2E reset against non-test target database: {parsed.database!r}",
            file=sys.stderr,
        )
        return 1

    engine = create_db_engine(target_url)
    try:
        with engine.begin() as conn:
            conn.execute(
                text(
                    "TRUNCATE TABLE audit_logs, stock_transactions, "
                    "user_sessions, products, users RESTART IDENTITY CASCADE"
                )
            )

        from sqlalchemy.orm import Session

        with Session(engine) as session:
            admin = User(
                full_name="E2E Administrator",
                email=normalize_email("admin@e2e.sims.local"),
                password_hash=hash_password("AdminE2EPass1!"),
                role=UserRole.ADMIN.value,
                is_active=True,
                must_change_password=False,
            )
            session.add(admin)
            session.commit()
    finally:
        engine.dispose()

    print("Prepared sims_test with clean tables and admin@e2e.sims.local.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
