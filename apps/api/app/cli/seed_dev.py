"""Idempotent, production-guarded CLI to seed 5 sample products into local development."""

import os
import sys
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import create_db_engine
from app.models.enums import TransactionType, UserRole
from app.models.user import User
from app.repositories.product_repository import create_product, get_product_by_sku
from app.schemas.stock_transaction import StockMovementRequest
from app.services.stock_service import record_stock_movement

_PROHIBITED_PRODUCTION_ENVS = frozenset({"production", "prod"})


@dataclass(frozen=True)
class SampleProductSpec:
    """Definition for a sample development product and optional opening stock-in."""

    sku: str
    name: str
    category: str
    unit: str
    description: str
    minimum_stock_level: Decimal
    opening_quantity: Decimal


_SAMPLE_PRODUCTS: tuple[SampleProductSpec, ...] = (
    SampleProductSpec(
        sku="PAPER-A4-500",
        name="A4 Copy Paper (500 Sheets)",
        category="Paper",
        unit="ream",
        description="Standard 80gsm A4 copy and printing paper.",
        minimum_stock_level=Decimal("10.00"),
        opening_quantity=Decimal("35.00"),
    ),
    SampleProductSpec(
        sku="PEN-GEL-BLK",
        name="Black Gel Pens (12-Pack)",
        category="Writing",
        unit="box",
        description="0.5mm black ink gel pens packed by the dozen.",
        minimum_stock_level=Decimal("8.00"),
        opening_quantity=Decimal("20.00"),
    ),
    SampleProductSpec(
        sku="MARKER-WB-04",
        name="Whiteboard Markers (4-Color Set)",
        category="Writing",
        unit="set",
        description="Assorted dry-erase markers (black, blue, red, green).",
        minimum_stock_level=Decimal("6.00"),
        opening_quantity=Decimal("5.00"),
    ),
    SampleProductSpec(
        sku="FOLDER-MAN-50",
        name="Manila File Folders (50-Pack)",
        category="Filing",
        unit="pack",
        description="Letter-size manila folders with reinforced tabs.",
        minimum_stock_level=Decimal("5.00"),
        opening_quantity=Decimal("5.00"),
    ),
    SampleProductSpec(
        sku="TONER-LASER-BK",
        name="Black Laser Printer Toner",
        category="Printing",
        unit="cartridge",
        description="High-yield black laser toner cartridge for office printer.",
        minimum_stock_level=Decimal("3.00"),
        opening_quantity=Decimal("0.00"),
    ),
)


def seed_dev_products(db: Session, *, actor: User) -> dict[str, int]:
    """Idempotently create 5 sample products and record opening balances via stock-in."""
    products_created = 0
    transactions_created = 0

    for spec in _SAMPLE_PRODUCTS:
        if get_product_by_sku(db, spec.sku) is not None:
            continue

        product = create_product(
            db,
            sku=spec.sku,
            name=spec.name,
            category=spec.category,
            unit=spec.unit,
            description=spec.description,
            minimum_stock_level=spec.minimum_stock_level,
        )
        db.commit()
        db.refresh(product)
        products_created += 1

        if spec.opening_quantity > Decimal("0.00"):
            record_stock_movement(
                db,
                transaction_type=TransactionType.STOCK_IN,
                payload=StockMovementRequest(
                    product_id=product.id,
                    quantity=spec.opening_quantity,
                    reference_note="Opening balance — dev seed",
                ),
                actor=actor,
            )
            transactions_created += 1

    return {
        "products_created": products_created,
        "transactions_created": transactions_created,
    }


def main() -> int:
    """CLI entry point for seeding 5 sample products into local development DB."""
    settings = get_settings()
    resolved_env = (os.environ.get("APP_ENV") or settings.app_env).strip().lower()
    if resolved_env in _PROHIBITED_PRODUCTION_ENVS:
        print(
            "Refusing to run dev product seed when APP_ENV is production.",
            file=sys.stderr,
        )
        return 1

    target_url = os.environ.get("DATABASE_URL") or settings.database_url
    parsed = make_url(target_url)
    if not parsed.drivername.startswith("postgresql"):
        print(f"Dev seed requires PostgreSQL, got {parsed.drivername!r}.", file=sys.stderr)
        return 1

    engine = create_db_engine(target_url)
    try:
        with Session(engine) as db:
            actor_user = db.scalar(
                select(User)
                .where(User.role == UserRole.INVENTORY_STAFF.value, User.is_active.is_(True))
                .order_by(User.created_at.asc())
            )
            if actor_user is None:
                actor_user = db.scalar(
                    select(User)
                    .where(User.role == UserRole.ADMIN.value, User.is_active.is_(True))
                    .order_by(User.created_at.asc())
                )
            if actor_user is None:
                print(
                    "No active Inventory Staff or Administrator user found. "
                    "Run 'uv run python -m app.cli.bootstrap_admin' before running seed_dev.",
                    file=sys.stderr,
                )
                return 1

            actor_label = f"{actor_user.full_name} ({actor_user.role})"
            counts = seed_dev_products(db, actor=actor_user)
    finally:
        engine.dispose()

    print(
        f"Seeded dev products ({resolved_env}, db={parsed.database}, actor={actor_label}): "
        f"products_created={counts['products_created']}, "
        f"transactions_created={counts['transactions_created']}."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
