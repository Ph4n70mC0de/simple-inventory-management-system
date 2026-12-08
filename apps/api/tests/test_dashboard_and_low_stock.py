"""PostgreSQL fixture reconciliation tests for dashboard summary and low-stock monitoring."""

from collections.abc import Callable
from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.enums import TransactionType, UserRole
from app.models.product import Product
from app.models.user import User
from app.schemas.stock_transaction import StockMovementRequest
from app.services.stock_service import record_stock_movement


def _login(client: TestClient, *, email: str, password: str) -> None:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200


def test_dashboard_and_low_stock_require_auth_and_handle_empty_db(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """Anonymous callers get 401; authenticated empty DB returns zeroed summary metrics."""
    assert client.get("/api/v1/dashboard/summary").status_code == 401
    assert client.get("/api/v1/low-stock").status_code == 401

    user_factory(
        email="staff-empty@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    _login(client, email="staff-empty@sims.local", password="StaffPassword1!")

    dash = client.get("/api/v1/dashboard/summary")
    assert dash.status_code == 200
    assert dash.json() == {
        "metrics": {
            "total_active_products": 0,
            "total_quantity_on_hand": "0.00",
            "low_stock_count": 0,
            "out_of_stock_count": 0,
        },
        "attention_products": [],
        "recent_movements": [],
    }

    low = client.get("/api/v1/low-stock")
    assert low.status_code == 200
    assert low.json() == {
        "items": [],
        "total": 0,
        "low_stock_count": 0,
        "out_of_stock_count": 0,
        "page": 1,
        "page_size": 20,
        "total_pages": 1,
    }


def test_dashboard_and_low_stock_reconcile_with_canonical_fixtures(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Dashboard metrics, low-stock counts, and product statuses reconcile 100% across endpoints."""
    staff = user_factory(
        email="staff-dash@sims.local",
        full_name="Sam Staff",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )

    # 2 IN_STOCK (including minimum_stock_level == 0.00 with qty > 0)
    in_stock_1 = Product(
        sku="IN-01",
        name="Copy Paper",
        unit="ream",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("5.00"),
    )
    in_stock_2 = Product(
        sku="IN-02",
        name="Zero-Threshold Item",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("0.00"),
    )
    # 2 LOW_STOCK (1 strictly below min, 1 equal to min)
    low_1 = Product(
        sku="LOW-01",
        name="Blue Pens",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("5.00"),
    )
    low_2 = Product(
        sku="LOW-02",
        name="Staples",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("4.00"),
    )
    # 2 OUT_OF_STOCK (including minimum_stock_level == 0.00 with qty == 0)
    out_1 = Product(
        sku="OUT-01",
        name="Black Toner",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("2.00"),
    )
    out_2 = Product(
        sku="OUT-02",
        name="Folders",
        unit="pack",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("0.00"),
    )
    # 1 ARCHIVED (must be excluded from all active totals & low-stock lists)
    archived = Product(
        sku="ARCH-01",
        name="Retired Labeler",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("3.00"),
        is_active=False,
    )
    db_session.add_all([in_stock_1, in_stock_2, low_1, low_2, out_1, out_2, archived])
    db_session.commit()

    # Post stock movements to populate quantities and recent activity:
    # IN-01: 12.50, IN-02: 3.00, LOW-01: 2.50, LOW-02: 4.00 => total active qty = 22.00
    for prod, qty in [
        (in_stock_1, Decimal("12.50")),
        (in_stock_2, Decimal("3.00")),
        (low_1, Decimal("2.50")),
        (low_2, Decimal("4.00")),
    ]:
        record_stock_movement(
            db_session,
            transaction_type=TransactionType.STOCK_IN,
            payload=StockMovementRequest(
                product_id=prod.id,
                quantity=qty,
                reference_note="Opening balance",
            ),
            actor=staff,
        )

    _login(client, email="staff-dash@sims.local", password="StaffPassword1!")

    dash_res = client.get("/api/v1/dashboard/summary")
    assert dash_res.status_code == 200
    dash = dash_res.json()

    assert dash["metrics"] == {
        "total_active_products": 6,
        "total_quantity_on_hand": "22.00",
        "low_stock_count": 2,
        "out_of_stock_count": 2,
    }
    assert [item["sku"] for item in dash["attention_products"]] == [
        "OUT-01",
        "OUT-02",
        "LOW-01",
        "LOW-02",
    ]
    assert len(dash["recent_movements"]) == 4

    # Cross-check /api/v1/low-stock filters
    all_low = client.get("/api/v1/low-stock?status_filter=all").json()
    assert all_low["total"] == 4
    assert all_low["low_stock_count"] == 2
    assert all_low["out_of_stock_count"] == 2
    assert [item["sku"] for item in all_low["items"]] == [
        "OUT-01",
        "OUT-02",
        "LOW-01",
        "LOW-02",
    ]

    only_out = client.get("/api/v1/low-stock?status_filter=OUT_OF_STOCK").json()
    assert only_out["total"] == 2
    assert [item["sku"] for item in only_out["items"]] == ["OUT-01", "OUT-02"]

    only_low = client.get("/api/v1/low-stock?status_filter=LOW_STOCK").json()
    assert only_low["total"] == 2
    assert [item["sku"] for item in only_low["items"]] == ["LOW-01", "LOW-02"]

    # Reconcile against /api/v1/products counts
    products_in = client.get("/api/v1/products?stock_status=IN_STOCK").json()
    products_low = client.get("/api/v1/products?stock_status=LOW_STOCK").json()
    products_out = client.get("/api/v1/products?stock_status=OUT_OF_STOCK").json()
    assert products_in["total"] == 2
    assert products_low["total"] == dash["metrics"]["low_stock_count"]
    assert products_out["total"] == dash["metrics"]["out_of_stock_count"]
