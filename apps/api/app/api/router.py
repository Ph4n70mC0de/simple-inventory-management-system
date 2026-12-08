"""Root v1 API router."""

from fastapi import APIRouter

from app.api.routes import (
    auth,
    dashboard,
    health,
    low_stock,
    products,
    reports,
    stock_transactions,
    users,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(low_stock.router)
api_router.include_router(reports.router)
api_router.include_router(products.router)
api_router.include_router(stock_transactions.router)
api_router.include_router(users.router)
