"""PostgreSQL constraint and foreign-key integrity tests for the Phase 3 schema."""

from collections.abc import Callable
from decimal import Decimal

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.enums import TransactionType, UserRole
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.models.user import User


def test_product_rejects_negative_quantities(db_session: Session) -> None:
    """CHECK constraints prevent negative quantity_on_hand and minimum_stock_level."""
    bad_qty = Product(
        sku="SKU-NEG-1",
        name="Negative Qty Item",
        unit="piece",
        quantity_on_hand=Decimal("-1.00"),
        minimum_stock_level=Decimal("0.00"),
    )
    db_session.add(bad_qty)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()

    bad_min = Product(
        sku="SKU-NEG-2",
        name="Negative Min Item",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("-0.01"),
    )
    db_session.add(bad_min)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()


def test_product_enforces_unique_sku(db_session: Session) -> None:
    """Unique constraint rejects duplicate product SKUs."""
    db_session.add(Product(sku="SKU-UNIQ-1", name="First", unit="box"))
    db_session.flush()

    db_session.add(Product(sku="SKU-UNIQ-1", name="Second", unit="box"))
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()


def test_user_enforces_valid_role_and_unique_email(
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Users table enforces role CHECK constraint and unique email."""
    user_factory(email="staff@sims.local", role=UserRole.INVENTORY_STAFF)

    duplicate = User(
        full_name="Duplicate",
        email="staff@sims.local",
        password_hash="hashed",
        role=UserRole.INVENTORY_STAFF.value,
    )
    db_session.add(duplicate)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()

    bad_role = User(
        full_name="Invalid Role",
        email="badrole@sims.local",
        password_hash="hashed",
        role="SUPERUSER",
    )
    db_session.add(bad_role)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()


def test_stock_transaction_constraints_and_restrict_fk(
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Stock transactions enforce quantity > 0 and RESTRICT deletion of referenced entities."""
    staff = user_factory(email="ledger-staff@sims.local", role=UserRole.INVENTORY_STAFF)
    product = Product(
        sku="SKU-LEDGER-1",
        name="Printer Paper",
        unit="ream",
        quantity_on_hand=Decimal("10.00"),
        minimum_stock_level=Decimal("2.00"),
    )
    db_session.add(product)
    db_session.flush()

    invalid_txn = StockTransaction(
        product_id=product.id,
        performed_by=staff.id,
        transaction_type=TransactionType.STOCK_IN.value,
        quantity=Decimal("0.00"),
        quantity_before=Decimal("10.00"),
        quantity_after=Decimal("10.00"),
    )
    db_session.add(invalid_txn)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()

    # Re-create valid product/transaction after rollback
    product = Product(
        sku="SKU-LEDGER-2",
        name="Binder Clips",
        unit="box",
        quantity_on_hand=Decimal("5.00"),
        minimum_stock_level=Decimal("1.00"),
    )
    db_session.add(product)
    db_session.flush()

    valid_txn = StockTransaction(
        product_id=product.id,
        performed_by=staff.id,
        transaction_type=TransactionType.STOCK_IN.value,
        quantity=Decimal("5.00"),
        quantity_before=Decimal("0.00"),
        quantity_after=Decimal("5.00"),
    )
    db_session.add(valid_txn)
    db_session.commit()

    db_session.delete(product)
    with pytest.raises(IntegrityError):
        db_session.flush()
    db_session.rollback()
