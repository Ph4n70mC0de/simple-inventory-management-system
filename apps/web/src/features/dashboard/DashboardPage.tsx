import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Package,
  PackagePlus,
  XCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import {
  AlertBanner,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  LoadingSkeleton,
  StatusBadge,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { MovementHistoryTable } from "../stock/MovementHistoryTable";
import { fetchDashboardSummary } from "./dashboard-api";
import type { DashboardSummaryResponse } from "./types";

export function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchDashboardSummary();
      setSummary(data);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Failed to load dashboard summary.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  const recentMovementsTableData = summary
    ? {
        items: summary.recent_movements,
        total: summary.recent_movements.length,
        page: 1,
        page_size: 10,
        total_pages: 1,
      }
    : null;

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle="Dashboard"
      pageDescription="Live inventory counts, products needing attention, and recent stock movements."
      onSignOut={() => void handleSignOut()}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/products/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <PackagePlus className="h-4 w-4" aria-hidden="true" />
            <span>Add Product</span>
          </Link>
          <Link
            to="/stock-in"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-sm font-medium text-white hover:bg-blue-800"
          >
            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            <span>Stock In</span>
          </Link>
          <Link
            to="/stock-out"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
            <span>Stock Out</span>
          </Link>
        </div>
      }
    >
      {errorMessage ? (
        <AlertBanner variant="error" message={errorMessage} onRetry={() => void loadSummary()} />
      ) : isLoading ? (
        <LoadingSkeleton rows={6} label="Loading dashboard summary" />
      ) : summary ? (
        <div className="space-y-6">
          <section
            aria-label="Inventory summary metrics"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Total Products
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
                    {summary.metrics.total_active_products}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Active product records</p>
                </div>
                <div className="rounded-lg bg-blue-50 p-2.5 text-blue-700">
                  <Package className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Total Quantity on Hand
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
                    {summary.metrics.total_quantity_on_hand}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Unit count across active products</p>
                </div>
                <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
                  <Boxes className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Low Stock
                  </p>
                  <p className="mt-2 text-3xl font-bold text-amber-700 tabular-nums">
                    {summary.metrics.low_stock_count}
                  </p>
                  <Link
                    to="/low-stock?status=LOW_STOCK"
                    className="mt-1 inline-block text-xs font-medium text-blue-700 hover:underline"
                  >
                    View low-stock items
                  </Link>
                </div>
                <div className="rounded-lg bg-amber-50 p-2.5 text-amber-700">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Out of Stock
                  </p>
                  <p className="mt-2 text-3xl font-bold text-red-700 tabular-nums">
                    {summary.metrics.out_of_stock_count}
                  </p>
                  <Link
                    to="/low-stock?status=OUT_OF_STOCK"
                    className="mt-1 inline-block text-xs font-medium text-blue-700 hover:underline"
                  >
                    View out-of-stock items
                  </Link>
                </div>
                <div className="rounded-lg bg-red-50 p-2.5 text-red-700">
                  <XCircle className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          </section>

          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Products Needing Attention</CardTitle>
                <CardDescription>
                  Out-of-stock and low-stock active products ordered by urgency.
                </CardDescription>
              </div>
              <Link to="/low-stock" className="text-sm font-medium text-blue-700 hover:underline">
                View all low stock
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {summary.attention_products.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="All active products are sufficiently stocked"
                    description={
                      summary.metrics.total_active_products === 0
                        ? "Add your first product to begin tracking stock levels."
                        : "No active products are currently at or below their minimum stock level."
                    }
                    action={
                      summary.metrics.total_active_products === 0 ? (
                        <Link
                          to="/products/new"
                          className="inline-flex h-9 items-center rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
                        >
                          Add Product
                        </Link>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          SKU
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Product
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          On Hand
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Min Level
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Status
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {summary.attention_products.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                            {item.sku}
                          </td>
                          <td className="px-4 py-3">
                            <Link
                              to={`/products/${item.id}`}
                              className="font-medium text-blue-700 hover:underline"
                            >
                              {item.name}
                            </Link>
                            <span className="block text-xs text-slate-500">Unit: {item.unit}</span>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                            {item.quantity_on_hand}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                            {item.minimum_stock_level}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={item.stock_status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              to={`/stock-in?product_id=${item.id}`}
                              className="text-xs font-medium text-blue-700 hover:underline"
                            >
                              Stock In
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Stock Movements</CardTitle>
              <CardDescription>Latest 10 recorded stock-in and stock-out entries.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <MovementHistoryTable
                data={recentMovementsTableData}
                isLoading={false}
                errorMessage={null}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
