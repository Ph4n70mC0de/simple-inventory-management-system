"""Integration tests for the production-guarded fictional staging seed CLI."""

from decimal import Decimal

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.cli.seed_staging import assert_non_production_env, main, seed_staging_data
from app.models.audit_log import AuditLog
from app.models.enums import TransactionType
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.models.user import User


def test_seed_staging_refuses_production_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """Staging seed helper and CLI exit non-zero when APP_ENV=production."""
    with pytest.raises(RuntimeError, match="Refusing"):
        assert_non_production_env("production")

    monkeypatch.setenv("APP_ENV", "production")
    assert main([]) == 1


def test_seed_staging_populates_fictional_data_idempotently_and_reconciles(
    db_session: Session,
) -> None:
    """Staging seed creates fictional UAT records idempotently and preserves ledger parity."""
    first = seed_staging_data(db_session, app_env="staging")
    assert first == {"users_created": 3, "products_created": 4, "transactions_created": 4}

    second = seed_staging_data(db_session, app_env="staging")
    assert second == {"users_created": 0, "products_created": 0, "transactions_created": 0}

    users = list(db_session.scalars(select(User).order_by(User.email.asc())).all())
    assert [(u.email, u.role, u.is_active) for u in users] == [
        ("admin.uat@sims-staging.example", "ADMIN", True),
        ("inactive.uat@sims-staging.example", "INVENTORY_STAFF", False),
        ("staff.uat@sims-staging.example", "INVENTORY_STAFF", True),
    ]

    archived = db_session.scalar(select(Product).where(Product.sku == "UAT-ARCH-01"))
    assert archived is not None
    assert archived.is_active is False
    assert archived.quantity_on_hand == Decimal("0.00")

    archive_log = db_session.scalar(
        select(AuditLog).where(
            AuditLog.entity_id == archived.id,
            AuditLog.action == "PRODUCT_ARCHIVED",
        )
    )
    assert archive_log is not None

    total_product_balance = db_session.scalar(select(func.sum(Product.quantity_on_hand)))
    total_in = db_session.scalar(
        select(func.coalesce(func.sum(StockTransaction.quantity), Decimal("0.00"))).where(
            StockTransaction.transaction_type == TransactionType.STOCK_IN.value
        )
    )
    total_out = db_session.scalar(
        select(func.coalesce(func.sum(StockTransaction.quantity), Decimal("0.00"))).where(
            StockTransaction.transaction_type == TransactionType.STOCK_OUT.value
        )
    )
    assert total_product_balance == Decimal("24.00")
    assert total_in is not None and total_out is not None
    assert total_in - total_out == total_product_balance
