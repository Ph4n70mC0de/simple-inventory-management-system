"""Unit and PostgreSQL integration tests for product management and archiving."""

from collections.abc import Callable
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.models.enums import StockStatus, TransactionType, UserRole
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.models.user import User
from app.services.stock_status import classify_stock_status, normalize_sku


def _login(client: TestClient, *, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    csrf = client.cookies.get("sims_csrf")
    assert isinstance(csrf, str) and csrf
    return csrf


def test_stock_status_classification_and_sku_normalization() -> None:
    """Unit tests for low-stock rules and SKU normalization."""
    assert normalize_sku("  pen-001 ") == "PEN-001"
    assert (
        classify_stock_status(
            quantity_on_hand=Decimal("0.00"),
            minimum_stock_level=Decimal("5.00"),
            is_active=True,
        )
        == StockStatus.OUT_OF_STOCK
    )
    assert (
        classify_stock_status(
            quantity_on_hand=Decimal("5.00"),
            minimum_stock_level=Decimal("5.00"),
            is_active=True,
        )
        == StockStatus.LOW_STOCK
    )
    assert (
        classify_stock_status(
            quantity_on_hand=Decimal("5.01"),
            minimum_stock_level=Decimal("5.00"),
            is_active=True,
        )
        == StockStatus.IN_STOCK
    )
    assert (
        classify_stock_status(
            quantity_on_hand=Decimal("10.00"),
            minimum_stock_level=Decimal("5.00"),
            is_active=False,
        )
        == StockStatus.ARCHIVED
    )


def test_create_product_normalizes_sku_and_rejects_duplicate_and_direct_quantity(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """Staff/Admin can create products; duplicate SKUs and direct quantity overrides fail."""
    assert (
        client.post(
            "/api/v1/products", json={"sku": "A1", "name": "Item", "unit": "pc"}
        ).status_code
        == 401
    )

    user_factory(
        email="staff-prod@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    csrf = _login(client, email="staff-prod@sims.local", password="StaffPassword1!")

    create_res = client.post(
        "/api/v1/products",
        headers={"X-CSRF-Token": csrf},
        json={
            "sku": "  a4-paper ",
            "name": "A4 Bond Paper",
            "category": "Office Supplies",
            "unit": "ream",
            "description": "80gsm white paper",
            "minimum_stock_level": "5.00",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["sku"] == "A4-PAPER"
    assert created["quantity_on_hand"] == "0.00"
    assert created["minimum_stock_level"] == "5.00"
    assert created["is_active"] is True
    assert created["stock_status"] == "OUT_OF_STOCK"

    dup_res = client.post(
        "/api/v1/products",
        headers={"X-CSRF-Token": csrf},
        json={"sku": "A4-PAPER", "name": "Duplicate Paper", "unit": "ream"},
    )
    assert dup_res.status_code == 409
    assert dup_res.json()["error"]["code"] == "DUPLICATE_SKU"

    direct_qty = client.post(
        "/api/v1/products",
        headers={"X-CSRF-Token": csrf},
        json={
            "sku": "PEN-002",
            "name": "Ballpen",
            "unit": "piece",
            "quantity_on_hand": "50.00",
        },
    )
    assert direct_qty.status_code == 422

    bad_min = client.post(
        "/api/v1/products",
        headers={"X-CSRF-Token": csrf},
        json={
            "sku": "PEN-003",
            "name": "Marker",
            "unit": "piece",
            "minimum_stock_level": "-1.00",
        },
    )
    assert bad_min.status_code == 422


def test_update_product_blocks_quantity_override_and_filters_list(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """PATCH updates master fields without allowing quantity edits; GET supports search/filters."""
    user_factory(
        email="staff-list@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    csrf = _login(client, email="staff-list@sims.local", password="StaffPassword1!")

    p1 = Product(
        sku="PAPER-01",
        name="Printer Paper",
        category="Paper",
        unit="ream",
        quantity_on_hand=Decimal("12.00"),
        minimum_stock_level=Decimal("5.00"),
    )
    p2 = Product(
        sku="INK-01",
        name="Black Ink Cartridge",
        category="Toner",
        unit="box",
        quantity_on_hand=Decimal("2.00"),
        minimum_stock_level=Decimal("3.00"),
    )
    p3 = Product(
        sku="CLIP-01",
        name="Binder Clips",
        category="Fasteners",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("2.00"),
    )
    db_session.add_all([p1, p2, p3])
    db_session.commit()

    # Reject direct quantity override on PATCH
    override_res = client.patch(
        f"/api/v1/products/{p1.id}",
        headers={"X-CSRF-Token": csrf},
        json={"quantity_on_hand": "999.00"},
    )
    assert override_res.status_code == 422

    patch_res = client.patch(
        f"/api/v1/products/{p1.id}",
        headers={"X-CSRF-Token": csrf},
        json={"name": "Premium Printer Paper", "minimum_stock_level": "15.00"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "Premium Printer Paper"
    assert patch_res.json()["quantity_on_hand"] == "12.00"
    assert patch_res.json()["stock_status"] == "LOW_STOCK"

    low_res = client.get("/api/v1/products?stock_status=LOW_STOCK")
    assert low_res.status_code == 200
    assert low_res.json()["total"] == 2
    assert {item["sku"] for item in low_res.json()["items"]} == {"PAPER-01", "INK-01"}

    search_res = client.get("/api/v1/products?search=ink&page=1&page_size=5")
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1
    assert search_res.json()["items"][0]["sku"] == "INK-01"


def test_archive_product_requires_admin_and_zero_balance_and_preserves_history(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Only ADMIN can archive, requires 0.00 stock, preserves history, and audits action."""
    staff = user_factory(
        email="staff-arch@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    admin = user_factory(
        email="admin-arch@sims.local",
        password="AdminPassword1!",
        role=UserRole.ADMIN,
    )

    product_with_stock = Product(
        sku="LIVE-01",
        name="Active Stock Item",
        unit="piece",
        quantity_on_hand=Decimal("4.00"),
        minimum_stock_level=Decimal("1.00"),
    )
    zero_product = Product(
        sku="OLD-01",
        name="Discontinued Marker",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("1.00"),
    )
    db_session.add_all([product_with_stock, zero_product])
    db_session.flush()

    txn = StockTransaction(
        product_id=zero_product.id,
        performed_by=staff.id,
        transaction_type=TransactionType.STOCK_OUT.value,
        quantity=Decimal("2.00"),
        quantity_before=Decimal("2.00"),
        quantity_after=Decimal("0.00"),
        reference_note="Cleared remaining stock before retirement",
    )
    db_session.add(txn)
    db_session.commit()

    # Staff cannot archive
    staff_csrf = _login(client, email="staff-arch@sims.local", password="StaffPassword1!")
    staff_archive = client.delete(
        f"/api/v1/products/{zero_product.id}",
        headers={"X-CSRF-Token": staff_csrf},
    )
    assert staff_archive.status_code == 403
    client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": staff_csrf})

    # Admin cannot archive product with non-zero stock
    admin_csrf = _login(client, email="admin-arch@sims.local", password="AdminPassword1!")
    non_zero_res = client.delete(
        f"/api/v1/products/{product_with_stock.id}",
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert non_zero_res.status_code == 409
    assert non_zero_res.json()["error"]["code"] == "NON_ZERO_STOCK_CANNOT_ARCHIVE"
    assert non_zero_res.json()["error"]["details"] == {"quantity_on_hand": "4.00"}

    # Admin archives zero-balance product
    ok_archive = client.delete(
        f"/api/v1/products/{zero_product.id}",
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert ok_archive.status_code == 200
    archived_body = ok_archive.json()
    assert archived_body["is_active"] is False
    assert archived_body["stock_status"] == "ARCHIVED"

    # Excluded from default active list, visible under archived filter
    active_list = client.get("/api/v1/products")
    assert active_list.status_code == 200
    assert [item["sku"] for item in active_list.json()["items"]] == ["LIVE-01"]

    archived_list = client.get("/api/v1/products?active_filter=archived")
    assert archived_list.status_code == 200
    assert [item["sku"] for item in archived_list.json()["items"]] == ["OLD-01"]

    # Archived product cannot be edited via PATCH
    edit_archived = client.patch(
        f"/api/v1/products/{zero_product.id}",
        headers={"X-CSRF-Token": admin_csrf},
        json={"name": "Cannot Edit"},
    )
    assert edit_archived.status_code == 409
    assert edit_archived.json()["error"]["code"] == "PRODUCT_ARCHIVED"

    # Transaction history and audit log remain intact
    preserved_txn = db_session.scalar(
        select(StockTransaction).where(StockTransaction.product_id == zero_product.id)
    )
    assert preserved_txn is not None

    audit = db_session.scalar(
        select(AuditLog).where(
            AuditLog.actor_user_id == admin.id,
            AuditLog.action == "PRODUCT_ARCHIVED",
            AuditLog.entity_id == zero_product.id,
        )
    )
    assert audit is not None
