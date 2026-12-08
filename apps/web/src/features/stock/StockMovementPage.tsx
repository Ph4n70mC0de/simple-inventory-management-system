import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  StatusBadge,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { listProducts } from "../products/products-api";
import type { ProductRecord } from "../products/types";
import { MovementHistoryTable } from "./MovementHistoryTable";
import { listStockTransactions, recordStockIn, recordStockOut } from "./stock-api";
import type { StockTransactionListResponse, TransactionType } from "./types";

export interface StockMovementPageProps {
  mode: TransactionType;
}

const POSITIVE_DECIMAL_PATTERN = /^\d+(\.\d{1,2})?$/;

export function StockMovementPage({ mode }: StockMovementPageProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialProductId = searchParams.get("product_id") ?? "";

  const isStockIn = mode === "STOCK_IN";
  const pageTitle = isStockIn ? "Stock In" : "Stock Out";
  const pageDescription = isStockIn
    ? "Record incoming stock received or opening balances for active products."
    : "Record outgoing stock released with authoritative server-side balance validation.";

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [productId, setProductId] = useState(initialProductId);
  const [quantity, setQuantity] = useState("");
  const [referenceNote, setReferenceNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ productId?: string; quantity?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [historyData, setHistoryData] = useState<StockTransactionListResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const response = await listProducts({
        page: 1,
        page_size: 100,
        active_filter: "active",
        sort_by: "name",
        sort_order: "asc",
      });
      setProducts(response.items);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setProductsError(error.message);
      } else {
        setProductsError("Failed to load active products.");
      }
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const response = await listStockTransactions({
        page: historyPage,
        page_size: 10,
        transaction_type: mode,
      });
      setHistoryData(response);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setHistoryError(error.message);
      } else {
        setHistoryError("Failed to load stock movement history.");
      }
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage, mode]);

  useEffect(() => {
    setProductId(initialProductId);
    setQuantity("");
    setReferenceNote("");
    setFieldErrors({});
    setSubmitError(null);
    setSuccessMessage(null);
    setHistoryPage(1);
  }, [initialProductId, mode]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  if (!user) {
    return null;
  }

  const selectedProduct = products.find((item) => item.id === productId) ?? null;

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);

    const errors: { productId?: string; quantity?: string } = {};
    const trimmedQty = quantity.trim();

    if (!productId) {
      errors.productId = "Please select an active product.";
    }
    if (!trimmedQty || !POSITIVE_DECIMAL_PATTERN.test(trimmedQty) || Number(trimmedQty) <= 0) {
      errors.quantity = "Quantity must be greater than 0.00 with up to 2 decimal places.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const payload = {
        product_id: productId,
        quantity: Number(trimmedQty).toFixed(2),
        reference_note: referenceNote.trim() || null,
      };
      const posted = isStockIn ? await recordStockIn(payload) : await recordStockOut(payload);
      setSuccessMessage(
        `${isStockIn ? "Stock In" : "Stock Out"} recorded for ${posted.product.name} (${posted.product.sku}). New quantity on hand: ${posted.quantity_after} ${posted.product.unit}.`,
      );
      setQuantity("");
      setReferenceNote("");
      await Promise.all([loadProducts(), loadHistory()]);
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.code === "INSUFFICIENT_STOCK") {
          const available = error.details.available_quantity;
          const unit = error.details.unit ?? selectedProduct?.unit ?? "";
          setSubmitError(
            available !== undefined
              ? `Insufficient stock for this stock-out request. Available quantity is ${String(available)} ${String(unit).trim()}.`
              : error.message,
          );
        } else {
          setSubmitError(error.message);
        }
      } else {
        setSubmitError("Unable to record stock movement right now.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle={pageTitle}
      pageDescription={pageDescription}
      onSignOut={() => void handleSignOut()}
      headerActions={
        <Link
          to="/products"
          className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          View Products
        </Link>
      }
    >
      <div className="space-y-6">
        {productsError ? (
          <AlertBanner
            variant="error"
            message={productsError}
            onRetry={() => void loadProducts()}
          />
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{isStockIn ? "Record Stock In" : "Record Stock Out"}</CardTitle>
              <CardDescription>
                {isStockIn
                  ? 'All receipts update the product balance atomically. Use a note like "Opening balance" for initial starting stock.'
                  : "Requests exceeding current database balance are rejected atomically."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {successMessage ? <AlertBanner variant="success" message={successMessage} /> : null}
                {submitError ? <AlertBanner variant="error" message={submitError} /> : null}

                <FormField
                  id="stock-product"
                  label="Product"
                  required
                  error={fieldErrors.productId}
                >
                  <select
                    id="stock-product"
                    name="product_id"
                    value={productId}
                    disabled={productsLoading}
                    onChange={(e) => setProductId(e.target.value)}
                    aria-invalid={fieldErrors.productId ? "true" : undefined}
                    aria-describedby={fieldErrors.productId ? "stock-product-error" : undefined}
                    className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="">
                      {productsLoading ? "Loading active products..." : "Select an active product"}
                    </option>
                    {products.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.sku} — {item.name} ({item.quantity_on_hand} {item.unit})
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField
                  id="stock-quantity"
                  label="Quantity"
                  required
                  helperText={
                    selectedProduct
                      ? `Unit: ${selectedProduct.unit} (strictly greater than 0.00, max 2 decimals).`
                      : "Enter a positive quantity (up to 2 decimal places)."
                  }
                  error={fieldErrors.quantity}
                >
                  <input
                    id="stock-quantity"
                    name="quantity"
                    type="text"
                    inputMode="decimal"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    aria-invalid={fieldErrors.quantity ? "true" : undefined}
                    aria-describedby={
                      fieldErrors.quantity ? "stock-quantity-error" : "stock-quantity-helper"
                    }
                    className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums"
                  />
                </FormField>

                <FormField
                  id="stock-note"
                  label="Reference Note"
                  helperText={
                    isStockIn
                      ? 'Optional (e.g., "Opening balance", "Supplier delivery #104").'
                      : 'Optional (e.g., "Issued to Admin Office").'
                  }
                >
                  <textarea
                    id="stock-note"
                    name="reference_note"
                    rows={2}
                    maxLength={500}
                    value={referenceNote}
                    onChange={(e) => setReferenceNote(e.target.value)}
                    aria-describedby="stock-note-helper"
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </FormField>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" isLoading={isSubmitting}>
                    {isStockIn ? "Submit Stock In" : "Submit Stock Out"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Selected Product Balance</CardTitle>
              <CardDescription>Authoritative current balance</CardDescription>
            </CardHeader>
            <CardContent>
              {selectedProduct ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      {selectedProduct.sku}
                    </span>
                    <StatusBadge status={selectedProduct.stock_status} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-600 uppercase">
                      Available on Hand
                    </p>
                    <p className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">
                      {selectedProduct.quantity_on_hand}{" "}
                      <span className="text-base font-normal text-slate-600">
                        {selectedProduct.unit}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-600 uppercase">
                      Minimum Stock Level
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                      {selectedProduct.minimum_stock_level} {selectedProduct.unit}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  Select a product to inspect its current stock on hand and minimum threshold.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent {pageTitle} Movements</CardTitle>
            <CardDescription>Immutable transaction ledger ordered newest first.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <MovementHistoryTable
              data={historyData}
              isLoading={historyLoading}
              errorMessage={historyError}
              onRetry={() => void loadHistory()}
              onPageChange={(nextPage) => setHistoryPage(nextPage)}
            />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
