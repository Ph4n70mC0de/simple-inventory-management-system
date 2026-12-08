"""Phase 8 integration tests for security headers, RBAC/CSRF, XSS/SQLi safety, and indexes."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Connection, event, select, text
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.enums import TransactionType, UserRole
from app.models.product import Product
from app.models.user import User
from app.models.user_session import UserSession
from app.schemas.stock_transaction import StockMovementRequest
from app.services.stock_service import record_stock_movement


def _login(client: TestClient, *, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    csrf = client.cookies.get("sims_csrf")
    assert isinstance(csrf, str) and csrf
    return csrf


def test_security_headers_and_request_id_present(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """API responses include security headers, Cache-Control: no-store, and X-Request-ID."""
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.headers["X-Content-Type-Options"] == "nosniff"
    assert health.headers["X-Frame-Options"] == "DENY"
    assert health.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert health.headers["Cache-Control"] == "no-store"
    assert health.headers["X-Request-ID"]

    user_factory(
        email="sec-headers@sims.local",
        password="HeaderPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    _login(client, email="sec-headers@sims.local", password="HeaderPassword1!")
    me_res = client.get("/api/v1/auth/me")
    assert me_res.status_code == 200
    assert me_res.headers["Cache-Control"] == "no-store"
    assert me_res.headers["X-Frame-Options"] == "DENY"

    assert Settings(app_env="production").cookie_secure is True
    assert Settings(app_env="development").cookie_secure is False


def test_complete_rbac_and_csrf_boundary_matrix(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Enforce anonymous 401, staff 403 on admin routes, and CSRF 403 on mutations."""
    protected_gets = [
        "/api/v1/auth/me",
        "/api/v1/dashboard/summary",
        "/api/v1/products",
        "/api/v1/stock-transactions",
        "/api/v1/low-stock",
        "/api/v1/reports/inventory",
        "/api/v1/reports/transactions",
        "/api/v1/users",
    ]
    for path in protected_gets:
        assert client.get(path).status_code == 401

    staff = user_factory(
        email="rbac-staff@sims.local",
        full_name="Sam Staff",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    prod = Product(
        sku="RBAC-01",
        name="RBAC Product",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("1.00"),
        is_active=True,
    )
    db_session.add(prod)
    db_session.commit()

    staff_csrf = _login(client, email="rbac-staff@sims.local", password="StaffPassword1!")

    # INVENTORY_STAFF is blocked from all admin-only operations with 403 FORBIDDEN
    del_res = client.delete(f"/api/v1/products/{prod.id}", headers={"X-CSRF-Token": staff_csrf})
    assert del_res.status_code == 403
    assert client.get("/api/v1/users").status_code == 403
    assert (
        client.post(
            "/api/v1/users",
            headers={"X-CSRF-Token": staff_csrf},
            json={
                "full_name": "Blocked User",
                "email": "blocked-user@sims.local",
                "role": "INVENTORY_STAFF",
                "temporary_password": "TempPassword1!",
            },
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/users/{staff.id}",
            headers={"X-CSRF-Token": staff_csrf},
            json={"role": "ADMIN"},
        ).status_code
        == 403
    )

    # Login as ADMIN to verify CSRF failure across all mutation methods without valid X-CSRF-Token
    user_factory(
        email="rbac-admin@sims.local",
        full_name="Ada Admin",
        password="AdminPassword1!",
        role=UserRole.ADMIN,
    )
    _login(client, email="rbac-admin@sims.local", password="AdminPassword1!")

    csrf_mutations: list[tuple[str, str, dict[str, Any] | None]] = [
        (
            "POST",
            "/api/v1/products",
            {"sku": "CSRF-1", "name": "CSRF Item", "unit": "box", "minimum_stock_level": "1.00"},
        ),
        ("PATCH", f"/api/v1/products/{prod.id}", {"name": "Tampered"}),
        ("DELETE", f"/api/v1/products/{prod.id}", None),
        (
            "POST",
            "/api/v1/stock-transactions/in",
            {"product_id": str(prod.id), "quantity": "1.00"},
        ),
        (
            "POST",
            "/api/v1/stock-transactions/out",
            {"product_id": str(prod.id), "quantity": "1.00"},
        ),
        (
            "POST",
            "/api/v1/users",
            {
                "full_name": "CSRF User",
                "email": "csrf@sims.local",
                "role": "INVENTORY_STAFF",
                "temporary_password": "TempPassword1!",
            },
        ),
        ("PATCH", f"/api/v1/users/{staff.id}", {"is_active": False}),
        ("POST", "/api/v1/auth/logout", None),
    ]

    for method, url, payload in csrf_mutations:
        res_missing = client.request(method, url, json=payload)
        assert res_missing.status_code == 403
        assert res_missing.json()["error"]["code"] == "CSRF_VALIDATION_FAILED"

        res_bad = client.request(
            method,
            url,
            json=payload,
            headers={"X-CSRF-Token": "invalid-csrf-token"},
        )
        assert res_bad.status_code == 403
        assert res_bad.json()["error"]["code"] == "CSRF_VALIDATION_FAILED"


def test_expired_session_is_rejected_with_401(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Sessions whose expires_at is in the past are immediately rejected with 401."""
    user = user_factory(
        email="expiring@sims.local",
        password="ExpiringPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    _login(client, email="expiring@sims.local", password="ExpiringPassword1!")
    assert client.get("/api/v1/auth/me").status_code == 200

    session_row = db_session.scalar(select(UserSession).where(UserSession.user_id == user.id))
    assert session_row is not None
    session_row.expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db_session.commit()

    expired_res = client.get("/api/v1/auth/me")
    assert expired_res.status_code == 401
    assert expired_res.json()["error"]["code"] == "UNAUTHORIZED"


def test_sql_injection_and_xss_payloads_handled_safely(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Parameterized queries block SQL injection strings and preserve raw payloads safely."""
    user_factory(
        email="safe-input@sims.local",
        password="SafePassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    csrf = _login(client, email="safe-input@sims.local", password="SafePassword1!")

    sqli_res = client.get(
        "/api/v1/products",
        params={"search": "' OR '1'='1'; DROP TABLE products; --"},
    )
    assert sqli_res.status_code == 200
    assert sqli_res.json()["items"] == []

    xss_name = "<script>alert('xss')</script> Supply Box"
    create_res = client.post(
        "/api/v1/products",
        headers={"X-CSRF-Token": csrf},
        json={
            "sku": "XSS-01",
            "name": xss_name,
            "unit": "box",
            "description": "<img src=x onerror=alert(1)>",
            "minimum_stock_level": "2.00",
        },
    )
    assert create_res.status_code == 201
    prod_id = create_res.json()["id"]

    txn_res = client.post(
        "/api/v1/stock-transactions/in",
        headers={"X-CSRF-Token": csrf},
        json={
            "product_id": prod_id,
            "quantity": "5.00",
            "reference_note": "<svg onload=alert(1)> received",
        },
    )
    assert txn_res.status_code == 201

    assert db_session.scalar(select(Product).where(Product.sku == "XSS-01")) is not None


def test_pagination_bounds_postgresql_indexes_and_no_n_plus_one(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Verify bounded page_size <= 100, PostgreSQL indexes, and constant SQL query counts."""
    staff = user_factory(
        email="perf-staff@sims.local",
        full_name="Perf Staff",
        password="PerfPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    _login(client, email="perf-staff@sims.local", password="PerfPassword1!")

    for endpoint in (
        "/api/v1/products?page_size=101",
        "/api/v1/stock-transactions?page_size=101",
        "/api/v1/low-stock?page_size=101",
        "/api/v1/reports/inventory?page_size=101",
        "/api/v1/reports/transactions?page_size=101",
    ):
        assert client.get(endpoint).status_code == 422

    # Confirm all 8 planned PostgreSQL indexes exist in pg_indexes
    rows: list[Any] = list(
        db_session.execute(
            text("SELECT indexname FROM pg_indexes WHERE schemaname = 'public'")
        ).scalars()
    )
    index_names = {str(name) for name in rows}
    expected_indexes = {
        "ix_products_active_name",
        "ix_products_active_stock_levels",
        "ix_user_sessions_user_active",
        "ix_stock_transactions_created_desc",
        "ix_stock_transactions_product_created",
        "ix_stock_transactions_type_created",
        "ix_audit_logs_created_desc",
        "ix_audit_logs_entity",
    }
    assert expected_indexes.issubset(index_names)

    # Seed 15 products and 15 transactions to check against N+1 query scaling
    for idx in range(15):
        product = Product(
            sku=f"PERF-{idx:02d}",
            name=f"Perf Item {idx:02d}",
            unit="piece",
            quantity_on_hand=Decimal("0.00"),
            minimum_stock_level=Decimal("5.00"),
            is_active=True,
        )
        db_session.add(product)
        db_session.commit()
        record_stock_movement(
            db_session,
            transaction_type=TransactionType.STOCK_IN,
            payload=StockMovementRequest(product_id=product.id, quantity=Decimal("3.00")),
            actor=staff,
        )

    engine = db_session.get_bind()
    query_count = 0

    def _count_queries(
        _conn: Connection,
        _cursor: Any,
        _statement: str,
        _parameters: Any,
        _context: Any,
        _executemany: bool,
    ) -> None:
        nonlocal query_count
        query_count += 1

    event.listen(engine, "before_cursor_execute", _count_queries)
    try:
        query_count = 0
        dash = client.get("/api/v1/dashboard/summary")
        assert dash.status_code == 200
        assert query_count <= 8

        query_count = 0
        txn_rep = client.get("/api/v1/reports/transactions?page_size=15")
        assert txn_rep.status_code == 200
        assert len(txn_rep.json()["items"]) == 15
        assert query_count <= 8
    finally:
        event.remove(engine, "before_cursor_execute", _count_queries)
