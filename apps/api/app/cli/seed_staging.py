"""Idempotent, production-guarded CLI to seed fictional staging data for UAT."""

import argparse
import os
import sys
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password, normalize_email
from app.db.session import create_db_engine
from app.models.enums import TransactionType, UserRole
from app.models.user import User
from app.repositories.product_repository import create_product, get_product_by_sku
from app.repositories.user_repository import create_user, get_user_by_email
from app.schemas.stock_transaction import StockMovementRequest
from app.services.product_service import archive_product_record
from app.services.stock_service import record_stock_movement

_PROHIBITED_PRODUCTION_ENVS = frozenset({"production", "prod"})


def assert_non_production_env(app_env: str | None = None) -> str:
    """Reject execution when running in a production environment."""
    resolved = (app_env if app_env is not None else os.environ.get("APP_ENV", "")).strip().lower()
    if resolved in _PROHIBITED_PRODUCTION_ENVS:
        raise RuntimeError("Refusing to run staging fictional seed CLI when APP_ENV is production.")
    return resolved or "staging"


def _ensure_user(
    db: Session,
    *,
    email: str,
    full_name: str,
    password: str,
    role: UserRole,
    is_active: bool,
) -> tuple[User, bool]:
    normalized = normalize_email(email)
    existing = get_user_by_email(db, normalized)
    if existing is not None:
        return existing, False
    user = create_user(
        db,
        full_name=full_name,
        email=normalized,
        password_hash=hash_password(password),
        role=role,
        is_active=is_active,
        must_change_password=False,
    )
    db.commit()
    db.refresh(user)
    return user, True


def seed_staging_data(db: Session, *, app_env: str | None = None) -> dict[str, int]:
    """Idempotently populate fictional staging accounts and products for UAT."""
    assert_non_production_env(app_env)

    users_created = 0
    products_created = 0
    transactions_created = 0

    admin_user, created_admin = _ensure_user(
        db,
        email="admin.uat@sims-staging.example",
        full_name="UAT Administrator",
        password="StagingAdmin1!",
        role=UserRole.ADMIN,
        is_active=True,
    )
    users_created += int(created_admin)

    _, created_staff = _ensure_user(
        db,
        email="staff.uat@sims-staging.example",
        full_name="UAT Inventory Staff",
        password="StagingStaff1!",
        role=UserRole.INVENTORY_STAFF,
        is_active=True,
    )
    users_created += int(created_staff)

    _, created_inactive = _ensure_user(
        db,
        email="inactive.uat@sims-staging.example",
        full_name="UAT Inactive User",
        password="InactiveUser1!",
        role=UserRole.INVENTORY_STAFF,
        is_active=False,
    )
    users_created += int(created_inactive)

    if get_product_by_sku(db, "UAT-IN-01") is None:
        prod_in = create_product(
            db,
            sku="UAT-IN-01",
            name="Fictional Copy Paper",
            category="Paper",
            unit="ream",
            description="Fictional staging UAT product (In Stock).",
            minimum_stock_level=Decimal("5.00"),
        )
        db.commit()
        db.refresh(prod_in)
        record_stock_movement(
            db,
            transaction_type=TransactionType.STOCK_IN,
            payload=StockMovementRequest(
                product_id=prod_in.id,
                quantity=Decimal("20.00"),
                reference_note="Opening balance — fictional staging UAT",
            ),
            actor=admin_user,
        )
        products_created += 1
        transactions_created += 1

    if get_product_by_sku(db, "UAT-LOW-01") is None:
        prod_low = create_product(
            db,
            sku="UAT-LOW-01",
            name="Fictional Gel Pens",
            category="Writing",
            unit="box",
            description="Fictional staging UAT product (Low Stock).",
            minimum_stock_level=Decimal("5.00"),
        )
        db.commit()
        db.refresh(prod_low)
        record_stock_movement(
            db,
            transaction_type=TransactionType.STOCK_IN,
            payload=StockMovementRequest(
                product_id=prod_low.id,
                quantity=Decimal("4.00"),
                reference_note="Opening balance — fictional staging UAT",
            ),
            actor=admin_user,
        )
        products_created += 1
        transactions_created += 1

    if get_product_by_sku(db, "UAT-OUT-01") is None:
        create_product(
            db,
            sku="UAT-OUT-01",
            name="Fictional Black Toner",
            category="Printing",
            unit="cartridge",
            description="Fictional staging UAT product (Out of Stock).",
            minimum_stock_level=Decimal("2.00"),
        )
        db.commit()
        products_created += 1

    if get_product_by_sku(db, "UAT-ARCH-01") is None:
        prod_arch = create_product(
            db,
            sku="UAT-ARCH-01",
            name="Fictional Retired Binder",
            category="Filing",
            unit="piece",
            description="Fictional staging UAT product archived with history.",
            minimum_stock_level=Decimal("1.00"),
        )
        db.commit()
        db.refresh(prod_arch)
        record_stock_movement(
            db,
            transaction_type=TransactionType.STOCK_IN,
            payload=StockMovementRequest(
                product_id=prod_arch.id,
                quantity=Decimal("3.00"),
                reference_note="Opening balance — retired binder",
            ),
            actor=admin_user,
        )
        record_stock_movement(
            db,
            transaction_type=TransactionType.STOCK_OUT,
            payload=StockMovementRequest(
                product_id=prod_arch.id,
                quantity=Decimal("3.00"),
                reference_note="Cleared balance before archive",
            ),
            actor=admin_user,
        )
        archive_product_record(db, product_id=prod_arch.id, actor=admin_user)
        products_created += 1
        transactions_created += 2

    return {
        "users_created": users_created,
        "products_created": products_created,
        "transactions_created": transactions_created,
    }


def main(argv: list[str] | None = None) -> int:
    """CLI entry point for fictional staging dataset seeding."""
    parser = argparse.ArgumentParser(
        description="Seed fictional UAT records into a non-production PostgreSQL database.",
    )
    parser.add_argument(
        "--reset-test-db",
        action="store_true",
        help="Truncate sims_test tables first (permitted only when target DB is sims_test).",
    )
    args = parser.parse_args(argv)

    try:
        resolved_env = assert_non_production_env()
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        return 1

    settings = get_settings()
    target_url = (
        os.environ.get("TEST_DATABASE_URL") or settings.test_database_url
        if args.reset_test_db
        else os.environ.get("DATABASE_URL") or settings.database_url
    )
    parsed = make_url(target_url)
    if not parsed.drivername.startswith("postgresql"):
        print(f"Staging seed requires PostgreSQL, got {parsed.drivername!r}.", file=sys.stderr)
        return 1

    if args.reset_test_db:
        if resolved_env not in {"staging", "test"} or parsed.database != "sims_test":
            print(
                f"Refusing --reset-test-db on {parsed.database!r} (APP_ENV={resolved_env!r}).",
                file=sys.stderr,
            )
            return 1

    engine = create_db_engine(target_url)
    try:
        if args.reset_test_db:
            with engine.begin() as conn:
                conn.execute(
                    text(
                        "TRUNCATE TABLE audit_logs, stock_transactions, "
                        "user_sessions, products, users RESTART IDENTITY CASCADE"
                    )
                )

        with Session(engine) as session:
            counts = seed_staging_data(session, app_env=resolved_env)
    finally:
        engine.dispose()

    print(
        f"Seeded fictional staging data ({resolved_env}, db={parsed.database}): "
        f"users={counts['users_created']}, products={counts['products_created']}, "
        f"transactions={counts['transactions_created']}."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
