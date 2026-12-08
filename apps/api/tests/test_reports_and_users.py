"""PostgreSQL integration tests for inventory/transaction reports and Admin user management."""

from collections.abc import Callable
from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.main import app
from app.models.audit_log import AuditLog
from app.models.enums import TransactionType, UserRole
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.models.user import User
from app.schemas.stock_transaction import StockMovementRequest
from app.schemas.users import UserUpdateRequest
from app.services.stock_service import record_stock_movement
from app.services.user_service import update_user_account


def _login(client: TestClient, *, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    csrf = client.cookies.get("sims_csrf")
    assert isinstance(csrf, str) and csrf
    return csrf


def test_reports_require_authentication(client: TestClient) -> None:
    """Anonymous callers receive 401 on all report endpoints."""
    assert client.get("/api/v1/reports/inventory").status_code == 401
    assert client.get("/api/v1/reports/transactions").status_code == 401


def test_inventory_report_filters_sorts_and_reconciles_balances(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Inventory report excludes archived items, filters by status, and reconciles totals."""
    staff = user_factory(
        email="staff-report@sims.local",
        full_name="Sam Staff",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )

    p_in = Product(
        sku="REP-IN",
        name="Alpha Copy Paper",
        category="Paper",
        unit="ream",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("5.00"),
        is_active=True,
    )
    p_low = Product(
        sku="REP-LOW",
        name="Beta Gel Pen",
        category="Writing",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("3.00"),
        is_active=True,
    )
    p_out = Product(
        sku="REP-OUT",
        name="Gamma Stapler",
        category="Desk",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("2.00"),
        is_active=True,
    )
    p_arch = Product(
        sku="REP-ARCH",
        name="Archived Folder",
        category="Filing",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("1.00"),
        is_active=False,
    )
    db_session.add_all([p_in, p_low, p_out, p_arch])
    db_session.commit()

    record_stock_movement(
        db_session,
        transaction_type=TransactionType.STOCK_IN,
        payload=StockMovementRequest(product_id=p_in.id, quantity=Decimal("12.50")),
        actor=staff,
    )
    record_stock_movement(
        db_session,
        transaction_type=TransactionType.STOCK_IN,
        payload=StockMovementRequest(product_id=p_low.id, quantity=Decimal("3.00")),
        actor=staff,
    )

    _login(client, email="staff-report@sims.local", password="StaffPassword1!")

    full = client.get("/api/v1/reports/inventory?sort_by=quantity_on_hand&sort_order=desc")
    assert full.status_code == 200
    body = full.json()
    assert body["summary"] == {
        "total_matching_products": 3,
        "total_quantity_on_hand": "15.50",
        "in_stock_count": 1,
        "low_stock_count": 1,
        "out_of_stock_count": 1,
    }
    assert [item["sku"] for item in body["items"]] == ["REP-IN", "REP-LOW", "REP-OUT"]

    low_only = client.get("/api/v1/reports/inventory?stock_status=LOW_STOCK")
    assert low_only.status_code == 200
    low_body = low_only.json()
    assert low_body["summary"] == {
        "total_matching_products": 1,
        "total_quantity_on_hand": "3.00",
        "in_stock_count": 0,
        "low_stock_count": 1,
        "out_of_stock_count": 0,
    }
    assert [item["sku"] for item in low_body["items"]] == ["REP-LOW"]


def test_transaction_report_date_boundaries_filters_reconciliation_and_invalid_range(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Transaction report honors UTC inclusive date bounds, filters, and totals."""
    staff = user_factory(
        email="staff-txn-rep@sims.local",
        full_name="Sam Staff",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    prod_a = Product(
        sku="TXN-A",
        name="Notebook",
        unit="piece",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("5.00"),
        is_active=True,
    )
    prod_b = Product(
        sku="TXN-B",
        name="Marker",
        unit="box",
        quantity_on_hand=Decimal("0.00"),
        minimum_stock_level=Decimal("2.00"),
        is_active=True,
    )
    db_session.add_all([prod_a, prod_b])
    db_session.commit()

    txn1 = record_stock_movement(
        db_session,
        transaction_type=TransactionType.STOCK_IN,
        payload=StockMovementRequest(product_id=prod_a.id, quantity=Decimal("20.00")),
        actor=staff,
    )
    txn2 = record_stock_movement(
        db_session,
        transaction_type=TransactionType.STOCK_OUT,
        payload=StockMovementRequest(product_id=prod_a.id, quantity=Decimal("7.50")),
        actor=staff,
    )
    txn3 = record_stock_movement(
        db_session,
        transaction_type=TransactionType.STOCK_IN,
        payload=StockMovementRequest(product_id=prod_b.id, quantity=Decimal("10.00")),
        actor=staff,
    )

    # Pin deterministic UTC timestamps across December 1 and December 2, 2026.
    db_row_1 = db_session.get(StockTransaction, txn1.id)
    db_row_2 = db_session.get(StockTransaction, txn2.id)
    db_row_3 = db_session.get(StockTransaction, txn3.id)
    assert db_row_1 is not None and db_row_2 is not None and db_row_3 is not None
    db_row_1.created_at = datetime(2026, 12, 1, 23, 59, 0, tzinfo=UTC)
    db_row_2.created_at = datetime(2026, 12, 2, 0, 0, 0, tzinfo=UTC)
    db_row_3.created_at = datetime(2026, 12, 2, 12, 0, 0, tzinfo=UTC)
    db_session.commit()

    _login(client, email="staff-txn-rep@sims.local", password="StaffPassword1!")

    # Invalid date range rejected with 422 INVALID_DATE_RANGE
    invalid = client.get("/api/v1/reports/transactions?date_from=2026-12-05&date_to=2026-12-02")
    assert invalid.status_code == 422
    assert invalid.json()["error"]["code"] == "INVALID_DATE_RANGE"

    # Single day inclusive filter on 2026-12-02 captures txn2 (00:00:00Z) and txn3 (12:00:00Z)
    day2 = client.get("/api/v1/reports/transactions?date_from=2026-12-02&date_to=2026-12-02")
    assert day2.status_code == 200
    day2_body = day2.json()
    assert day2_body["summary"] == {
        "total_transactions": 2,
        "stock_in_count": 1,
        "stock_out_count": 1,
        "total_stock_in_quantity": "10.00",
        "total_stock_out_quantity": "7.50",
        "net_quantity_change": "2.50",
    }
    assert {item["id"] for item in day2_body["items"]} == {str(txn2.id), str(txn3.id)}

    # Unfiltered total across all movements reconciles with prod_a + prod_b final balances
    all_txns = client.get("/api/v1/reports/transactions")
    assert all_txns.status_code == 200
    all_summary = all_txns.json()["summary"]
    assert all_summary == {
        "total_transactions": 3,
        "stock_in_count": 2,
        "stock_out_count": 1,
        "total_stock_in_quantity": "30.00",
        "total_stock_out_quantity": "7.50",
        "net_quantity_change": "22.50",
    }
    assert Decimal(all_summary["net_quantity_change"]) == Decimal("12.50") + Decimal("10.00")

    # Product + movement type filter
    only_a_out = client.get(
        f"/api/v1/reports/transactions?product_id={prod_a.id}&transaction_type=STOCK_OUT"
    )
    assert only_a_out.status_code == 200
    assert only_a_out.json()["summary"]["total_transactions"] == 1
    assert only_a_out.json()["summary"]["net_quantity_change"] == "-7.50"


def test_users_endpoints_enforce_admin_rbac(
    client: TestClient,
    user_factory: Callable[..., User],
) -> None:
    """Anonymous users get 401; INVENTORY_STAFF gets 403 on all /users endpoints."""
    assert client.get("/api/v1/users").status_code == 401
    assert (
        client.post(
            "/api/v1/users",
            json={
                "full_name": "Unauthorized Attempt",
                "email": "unauth@sims.local",
                "role": "INVENTORY_STAFF",
                "temporary_password": "TempPassword1!",
            },
        ).status_code
        == 401
    )

    staff = user_factory(
        email="staff-only@sims.local",
        password="StaffPassword1!",
        role=UserRole.INVENTORY_STAFF,
    )
    csrf = _login(client, email="staff-only@sims.local", password="StaffPassword1!")

    assert client.get("/api/v1/users").status_code == 403
    assert (
        client.post(
            "/api/v1/users",
            headers={"X-CSRF-Token": csrf},
            json={
                "full_name": "Blocked Staff Create",
                "email": "blocked@sims.local",
                "role": "INVENTORY_STAFF",
                "temporary_password": "TempPassword1!",
            },
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/users/{staff.id}",
            headers={"X-CSRF-Token": csrf},
            json={"role": "ADMIN"},
        ).status_code
        == 403
    )


def test_admin_user_lifecycle_audit_logs_and_session_revocation(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Admin create/role/deactivate/reactivate/reset emit audit logs and revoke sessions."""
    user_factory(
        email="admin@sims.local",
        full_name="Ada Admin",
        password="AdminPassword1!",
        role=UserRole.ADMIN,
    )
    admin_csrf = _login(client, email="admin@sims.local", password="AdminPassword1!")

    # Create Inventory Staff account with mixed-case email
    initial_temp_pw = "TempStaffPass1!"
    created_res = client.post(
        "/api/v1/users",
        headers={"X-CSRF-Token": admin_csrf},
        json={
            "full_name": "  Alex Rivera  ",
            "email": "  Alex.Rivera@SIMS.local ",
            "role": "INVENTORY_STAFF",
            "temporary_password": initial_temp_pw,
        },
    )
    assert created_res.status_code == 201
    created = created_res.json()
    created_id = created["id"]
    assert created["email"] == "alex.rivera@sims.local"
    assert created["full_name"] == "Alex Rivera"
    assert created["role"] == "INVENTORY_STAFF"
    assert created["is_active"] is True
    assert created["must_change_password"] is True

    # Duplicate email returns 409 DUPLICATE_EMAIL
    dup_res = client.post(
        "/api/v1/users",
        headers={"X-CSRF-Token": admin_csrf},
        json={
            "full_name": "Duplicate Alex",
            "email": "ALEX.RIVERA@sims.local",
            "role": "INVENTORY_STAFF",
            "temporary_password": "AnotherPassword1!",
        },
    )
    assert dup_res.status_code == 409
    assert dup_res.json()["error"]["code"] == "DUPLICATE_EMAIL"

    # Update missing user returns 404 USER_NOT_FOUND
    missing_res = client.patch(
        f"/api/v1/users/{uuid4()}",
        headers={"X-CSRF-Token": admin_csrf},
        json={"is_active": False},
    )
    assert missing_res.status_code == 404
    assert missing_res.json()["error"]["code"] == "USER_NOT_FOUND"

    # Newly created user logs in on a separate client session
    with TestClient(app) as staff_client:
        _login(staff_client, email="alex.rivera@sims.local", password=initial_temp_pw)
        assert staff_client.get("/api/v1/auth/me").status_code == 200

        # Admin promotes then restores role
        role_up = client.patch(
            f"/api/v1/users/{created_id}",
            headers={"X-CSRF-Token": admin_csrf},
            json={"role": "ADMIN"},
        )
        assert role_up.status_code == 200
        assert role_up.json()["role"] == "ADMIN"

        # Admin deactivates user -> existing active staff session becomes 401 immediately
        deact = client.patch(
            f"/api/v1/users/{created_id}",
            headers={"X-CSRF-Token": admin_csrf},
            json={"is_active": False},
        )
        assert deact.status_code == 200
        assert deact.json()["is_active"] is False

        assert staff_client.get("/api/v1/auth/me").status_code == 401

        # Logging in while deactivated fails with 401
        blocked_login = staff_client.post(
            "/api/v1/auth/login",
            json={"email": "alex.rivera@sims.local", "password": initial_temp_pw},
        )
        assert blocked_login.status_code == 401

        # Reactivate and reset temporary password
        reactivate = client.patch(
            f"/api/v1/users/{created_id}",
            headers={"X-CSRF-Token": admin_csrf},
            json={"is_active": True},
        )
        assert reactivate.status_code == 200
        assert reactivate.json()["is_active"] is True

        # Sign back in with old password before reset
        _login(staff_client, email="alex.rivera@sims.local", password=initial_temp_pw)
        assert staff_client.get("/api/v1/auth/me").status_code == 200

        reset_temp_pw = "NewResetTemp99!"
        reset_res = client.patch(
            f"/api/v1/users/{created_id}",
            headers={"X-CSRF-Token": admin_csrf},
            json={"temporary_password": reset_temp_pw},
        )
        assert reset_res.status_code == 200
        assert reset_res.json()["must_change_password"] is True

        # Existing session revoked after temporary password reset
        assert staff_client.get("/api/v1/auth/me").status_code == 401
        # New temporary password works
        _login(staff_client, email="alex.rivera@sims.local", password=reset_temp_pw)

    # Verify audit logs recorded lifecycle events with zero password leakage
    logs = list(
        db_session.scalars(
            select(AuditLog)
            .where(AuditLog.entity_type == "user")
            .order_by(AuditLog.created_at.asc())
        ).all()
    )
    actions = [log.action for log in logs]
    assert "USER_CREATED" in actions
    assert "USER_ROLE_UPDATED" in actions
    assert "USER_DEACTIVATED" in actions
    assert "USER_REACTIVATED" in actions
    assert "USER_PASSWORD_RESET" in actions

    serialized_details = str([log.details for log in logs])
    assert initial_temp_pw not in serialized_details
    assert reset_temp_pw not in serialized_details
    assert "password_hash" not in serialized_details


def test_admin_self_modification_and_last_active_admin_guards(
    client: TestClient,
    db_session: Session,
    user_factory: Callable[..., User],
) -> None:
    """Admins cannot deactivate/demote themselves or remove the last active administrator."""
    admin_1 = user_factory(
        email="admin1@sims.local",
        full_name="Primary Admin",
        password="AdminPassword1!",
        role=UserRole.ADMIN,
    )
    admin_2 = user_factory(
        email="admin2@sims.local",
        full_name="Secondary Admin",
        password="AdminPassword2!",
        role=UserRole.ADMIN,
    )

    csrf_1 = _login(client, email="admin1@sims.local", password="AdminPassword1!")

    # Self deactivation & self demotion blocked
    self_deact = client.patch(
        f"/api/v1/users/{admin_1.id}",
        headers={"X-CSRF-Token": csrf_1},
        json={"is_active": False},
    )
    assert self_deact.status_code == 409
    assert self_deact.json()["error"]["code"] == "SELF_MODIFICATION_NOT_ALLOWED"

    self_demote = client.patch(
        f"/api/v1/users/{admin_1.id}",
        headers={"X-CSRF-Token": csrf_1},
        json={"role": "INVENTORY_STAFF"},
    )
    assert self_demote.status_code == 409
    assert self_demote.json()["error"]["code"] == "SELF_MODIFICATION_NOT_ALLOWED"

    # Deactivating admin_2 while admin_1 remains active succeeds
    ok_deact = client.patch(
        f"/api/v1/users/{admin_2.id}",
        headers={"X-CSRF-Token": csrf_1},
        json={"is_active": False},
    )
    assert ok_deact.status_code == 200

    # Re-activating admin_2, then verifying last-admin protection from another scenario:
    # Demote admin_2 to INVENTORY_STAFF (now only admin_1 is active ADMIN).
    demote_2 = client.patch(
        f"/api/v1/users/{admin_2.id}",
        headers={"X-CSRF-Token": csrf_1},
        json={"is_active": True, "role": "INVENTORY_STAFF"},
    )
    assert demote_2.status_code == 200

    # Verify LAST_ACTIVE_ADMIN defense-in-depth guard when only 1 active ADMIN remains
    with pytest.raises(AppError) as exc_info:
        update_user_account(
            db_session,
            user_id=admin_1.id,
            payload=UserUpdateRequest(is_active=False),
            actor=admin_2,
        )
    assert exc_info.value.code == "LAST_ACTIVE_ADMIN"

    users_list = client.get("/api/v1/users")
    assert users_list.status_code == 200
    assert users_list.json()["total"] == 2
