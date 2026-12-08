import { useCallback, useEffect, useState } from "react";
import { Archive, ArrowLeft, Pencil } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  LoadingSkeleton,
  StatusBadge,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { MovementHistoryTable } from "../stock/MovementHistoryTable";
import { listStockTransactions } from "../stock/stock-api";
import type { StockTransactionListResponse } from "../stock/types";
import { archiveProduct, getProduct } from "./products-api";
import type { ProductRecord } from "./types";

export function ProductDetailPage() {
  const { productId } = useParams<{ productId: string }>();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const [historyData, setHistoryData] = useState<StockTransactionListResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);

  const loadHistory = useCallback(async () => {
    if (!productId) {
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const result = await listStockTransactions({
        product_id: productId,
        page: historyPage,
        page_size: 10,
      });
      setHistoryData(result);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setHistoryError(error.message);
      } else {
        setHistoryError("Failed to load stock movement history.");
      }
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage, productId]);

  const load = useCallback(async () => {
    if (!productId) {
      setLoadError("Product identifier is missing.");
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const record = await getProduct(productId);
      setProduct(record);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setLoadError(error.message);
      } else {
        setLoadError("Failed to load product details.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  async function handleConfirmArchive() {
    if (!product) {
      return;
    }
    setActionError(null);
    setIsArchiving(true);
    try {
      const archived = await archiveProduct(product.id);
      setProduct(archived);
      setConfirmArchiveOpen(false);
    } catch (error) {
      setConfirmArchiveOpen(false);
      if (error instanceof ApiClientError) {
        setActionError(error.message);
      } else {
        setActionError("Unable to archive product right now.");
      }
    } finally {
      setIsArchiving(false);
    }
  }

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle={product ? product.name : "Product Details"}
      pageDescription={product ? `SKU: ${product.sku}` : "Inspect product record and stock level."}
      onSignOut={() => void handleSignOut()}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/products"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Products</span>
          </Link>

          {product && product.is_active ? (
            <Link
              to={`/products/${product.id}/edit`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-sm font-medium text-white hover:bg-blue-800"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>Edit Product</span>
            </Link>
          ) : null}

          {product && product.is_active && user.role === "ADMIN" ? (
            <Button variant="danger" size="sm" onClick={() => setConfirmArchiveOpen(true)}>
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>Archive Product</span>
            </Button>
          ) : null}
        </div>
      }
    >
      {isLoading ? (
        <LoadingSkeleton rows={4} label="Loading product details" />
      ) : loadError ? (
        <AlertBanner variant="error" message={loadError} onRetry={() => void load()} />
      ) : product ? (
        <div className="space-y-6">
          {actionError ? <AlertBanner variant="error" message={actionError} /> : null}

          {!product.is_active ? (
            <AlertBanner
              variant="info"
              title="Archived Product"
              message="This product is archived and excluded from active inventory lists and Stock In/Out selectors."
            />
          ) : null}

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle>Product Information</CardTitle>
                    <CardDescription>Master catalogue metadata</CardDescription>
                  </div>
                  <StatusBadge status={product.stock_status} />
                </div>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-medium text-slate-600">SKU</dt>
                    <dd className="mt-1 font-mono font-semibold text-slate-900">{product.sku}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-600">Unit of Measure</dt>
                    <dd className="mt-1 text-slate-900">{product.unit}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-600">Category</dt>
                    <dd className="mt-1 text-slate-900">{product.category ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-600">Lifecycle Status</dt>
                    <dd className="mt-1 text-slate-900">
                      {product.is_active ? "Active" : "Archived"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-medium text-slate-600">Description</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-slate-900">
                      {product.description ?? "No description recorded."}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Stock Summary</CardTitle>
                <CardDescription>Current balance and alert threshold</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-600 uppercase">Quantity on Hand</p>
                  <p className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">
                    {product.quantity_on_hand}{" "}
                    <span className="text-base font-normal text-slate-600">{product.unit}</span>
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-600 uppercase">
                    Minimum Stock Level
                  </p>
                  <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                    {product.minimum_stock_level} {product.unit}
                  </p>
                </div>

                {product.is_active ? (
                  <div className="flex flex-col gap-2 pt-2">
                    <Link
                      to={`/stock-in?product_id=${product.id}`}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                    >
                      Record Stock In
                    </Link>
                    <Link
                      to={`/stock-out?product_id=${product.id}`}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                    >
                      Record Stock Out
                    </Link>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Stock Movement History</CardTitle>
              <CardDescription>
                Immutable ledger of stock-in and stock-out movements for this product.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <MovementHistoryTable
                data={historyData}
                isLoading={historyLoading}
                errorMessage={historyError}
                onRetry={() => void loadHistory()}
                onPageChange={(nextPage) => setHistoryPage(nextPage)}
                hideProductColumn
              />
            </CardContent>
          </Card>

          <ConfirmDialog
            isOpen={confirmArchiveOpen}
            title={`Archive product "${product.name}"?`}
            description="Archiving removes this product from active inventory lists and Stock In/Out selectors while preserving all historical stock movements and reports. Only products with 0.00 quantity on hand can be archived."
            confirmLabel="Archive Product"
            confirmVariant="danger"
            isLoading={isArchiving}
            onConfirm={() => void handleConfirmArchive()}
            onCancel={() => setConfirmArchiveOpen(false)}
          />
        </div>
      ) : null}
    </AppShell>
  );
}
