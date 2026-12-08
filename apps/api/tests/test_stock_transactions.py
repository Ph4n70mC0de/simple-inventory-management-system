"""PostgreSQL integration, concurrency, and reconciliation tests for stock movements."""

import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import Engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.errors import AppError
from app.models.enums import TransactionType, UserRole
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.models.user import User
from app.schemas.stock_transaction import StockMovementRequest
from app.services.stock_service import reconcile_product_balance, record_stock_movement


def _login(client: TestClient, *, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    csrf = client.cookies.get("sims_csrf")
    assert isinstance(csrf, str) and csrf
    return csrf


def test_stock_in_and_out_atomic_updates_and_ledger_reconciliation(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Stock-in and stock-out update product balance and immutable ledger atomically."""
    staff = user_factory(
        email="staff-stock@sims.local",
        full_name="Sam Staff",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    product = Product(
        sku="PAPER-100",
        name="A4 Paper",
        unit="ream",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("5.00"),
    )
    db_session.add(product)
    db_session.commit()

    csrf = _login(client, email="staff-stock@sims.local", password="StaffPassword1!")

    in_res = client.post(
        "/api/v1/stock-transactions/in",
        headers={"X-CSRF-Token": csrf},
        json={
            "product_id": str(product.id),
            "quantity": "25.50",
            "reference_note": "Opening balance",
        },
    )
    assert in_res.status_code == 201
    in_body = in_res.json()
    assert in_body["transaction_type"] == "STOCK_IN"
    assert in_body["quantity"] == "25.50"
    assert in_body["quantity_before"] == "0.00"
    assert in_body["quantity_after"] == "25.50"
    assert in_body["performed_by"] == {"id": str(staff.id), "full_name": "Sam Staff"}
    assert in_body["reference_note"] == "Opening balance"

    out_res = client.post(
        "/api/v1/stock-transactions/out",
        headers={"X-CSRF-Token": csrf},
        json={
            "product_id": str(product.id),
            "quantity": "10.25",
            "reference_note": "Issued to Office A",
        },
    )
    assert out_res.status_code == 201
    out_body = out_res.json()
    assert out_body["transaction_type"] == "STOCK_OUT"
    assert out_body["quantity_before"] == "25.50"
    assert out_body["quantity_after"] == "15.25"

    stored_balance, ledger_balance = reconcile_product_balance(db_session, product_id=product.id)
    assert stored_balance == Decimal("15.25")
    assert ledger_balance == Decimal("15.25")


def test_stock_out_overdraft_and_invalid_payloads_leave_state_unchanged(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Insufficient stock, invalid quantities, spoofed fields, and archived items are rejected."""
    user_factory(
        email="staff-neg@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    active_product = Product(
        sku="PEN-100",
        name="Ballpen",
        unit="piece",
        quantity_on_hand=Decimal("10.00"),
        minimum_stock_level=Decimal("3.00"),
        is_active=True,
    )
    archived_product = Product(
        sku="PEN-OLD",
        name="Old Pen",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("1.00"),
        is_active=False,
    )
    db_session.add_all([active_product, archived_product])
    db_session.commit()

    csrf = _login(client, email="staff-neg@sims.local", password="StaffPassword1!")

    # Overdraft stock-out
    overdraft = client.post(
        "/api/v1/stock-transactions/out",
        headers={"X-CSRF-Token": csrf},
        json={"product_id": str(active_product.id), "quantity": "10.01"},
    )
    assert overdraft.status_code == 409
    err = overdraft.json()["error"]
    assert err["code"] == "INSUFFICIENT_STOCK"
    assert err["details"]["available_quantity"] == "10.00"

    # Zero or negative quantities fail 422
    assert (
        client.post(
            "/api/v1/stock-transactions/in",
            headers={"X-CSRF-Token": csrf},
            json={"product_id": str(active_product.id), "quantity": "0.00"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/stock-transactions/in",
            headers={"X-CSRF-Token": csrf},
            json={"product_id": str(active_product.id), "quantity": "-5.00"},
        ).status_code
        == 422
    )

    # Spoofed server-controlled field rejected
    assert (
        client.post(
            "/api/v1/stock-transactions/in",
            headers={"X-CSRF-Token": csrf},
            json={
                "product_id": str(active_product.id),
                "quantity": "1.00",
                "performed_by": "00000000-0000-0000-0000-000000000099",
            },
        ).status_code
        == 422
    )

    # Archived product rejected
    archived_res = client.post(
        "/api/v1/stock-transactions/in",
        headers={"X-CSRF-Token": csrf},
        json={"product_id": str(archived_product.id), "quantity": "5.00"},
    )
    assert archived_res.status_code == 409
    assert archived_res.json()["error"]["code"] == "PRODUCT_ARCHIVED"

    # Verify DB remained untouched
    db_session.expire_all()
    refreshed = db_session.get(Product, active_product.id)
    assert refreshed is not None
    assert refreshed.quantity_on_hand == Decimal("10.00")
    txn_count = db_session.scalar(select(func.count(StockTransaction.id)))
    assert txn_count == 0


def test_concurrent_stock_out_cannot_overdraw_product(
    test_engine: Engine,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Row-level locking ensures concurrent stock-out requests never create negative balances."""
    actor = user_factory(
        email="concurrent@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    product = Product(
        sku="CONC-01",
        name="Shared Toner",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("2.00"),
    )
    db_session.add(product)
    db_session.commit()

    # Seed opening stock of 10.00 via ledger so reconciliation also holds
    record_stock_movement(
        db_session,
        transaction_type=TransactionType.STOCK_IN,
        payload=StockMovementRequest(
            product_id=product.id,
            quantity=Decimal("10.00"),
            reference_note="Opening balance",
        ),
        actor=actor,
    )
    product_id = product.id
    actor_id = actor.id

    worker_count = 5
    barrier = threading.Barrier(worker_count)
    session_factory = sessionmaker(
        bind=test_engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )

    def attempt_stock_out() -> str:
        worker_db = session_factory()
        try:
            worker_actor = worker_db.get(User, actor_id)
            assert worker_actor is not None
            barrier.wait(timeout=10)
            record_stock_movement(
                worker_db,
                transaction_type=TransactionType.STOCK_OUT,
                payload=StockMovementRequest(
                    product_id=product_id,
                    quantity=Decimal("4.00"),
                    reference_note="Concurrent issue",
                ),
                actor=worker_actor,
            )
            return "OK"
        except AppError as exc:
            worker_db.rollback()
            return exc.code
        finally:
            worker_db.close()

    with ThreadPoolExecutor(max_workers=worker_count) as pool:
        futures = [pool.submit(attempt_stock_out) for _ in range(worker_count)]
        results = [future.result(timeout=15) for future in futures]

    assert results.count("OK") == 2
    assert results.count("INSUFFICIENT_STOCK") == 3

    db_session.expire_all()
    stored_balance, ledger_balance = reconcile_product_balance(db_session, product_id=product_id)
    assert stored_balance == Decimal("2.00")
    assert ledger_balance == Decimal("2.00")


def test_list_stock_transactions_filters_and_immutability(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """GET /stock-transactions filters by product/type; PATCH and DELETE are unsupported."""
    user_factory(
        email="staff-hist@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    p1 = Product(sku="HIST-1", name="Item 1", unit="box")
    p2 = Product(sku="HIST-2", name="Item 2", unit="box")
    db_session.add_all([p1, p2])
    db_session.commit()

    csrf = _login(client, email="staff-hist@sims.local", password="StaffPassword1!")

    client.post(
        "/api/v1/stock-transactions/in",
        headers={"X-CSRF-Token": csrf},
        json={"product_id": str(p1.id), "quantity": "8.00", "reference_note": "Batch A"},
    )
    client.post(
        "/api/v1/stock-transactions/out",
        headers={"X-CSRF-Token": csrf},
        json={"product_id": str(p1.id), "quantity": "3.00", "reference_note": "Issue A"},
    )
    client.post(
        "/api/v1/stock-transactions/in",
        headers={"X-CSRF-Token": csrf},
        json={"product_id": str(p2.id), "quantity": "5.00", "reference_note": "Batch B"},
    )

    by_product = client.get(f"/api/v1/stock-transactions?product_id={p1.id}")
    assert by_product.status_code == 200
    assert by_product.json()["total"] == 2

    by_type = client.get("/api/v1/stock-transactions?transaction_type=STOCK_OUT")
    assert by_type.status_code == 200
    assert by_type.json()["total"] == 1
    assert by_type.json()["items"][0]["reference_note"] == "Issue A"

    # Ledger endpoints are strictly immutable (no PATCH/DELETE)
    txn_id = by_type.json()["items"][0]["id"]
    assert (
        client.patch(
            f"/api/v1/stock-transactions/{txn_id}",
            headers={"X-CSRF-Token": csrf},
            json={"quantity": "1.00"},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/stock-transactions/{txn_id}",
            headers={"X-CSRF-Token": csrf},
        ).status_code
        == 404
    )
