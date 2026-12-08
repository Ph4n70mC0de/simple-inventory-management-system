import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  EmptyState,
  LoadingSkeleton,
  StatusBadge,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { fetchLowStock } from "./low-stock-api";
import type { LowStockListResponse, LowStockStatusFilter } from "./types";

const PAGE_SIZE = 20;

function parseInitialStatus(raw: string | null): LowStockStatusFilter {
  if (raw === "LOW_STOCK" || raw === "OUT_OF_STOCK") {
    return raw;
  }
  return "all";
}

export function LowStockPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState<LowStockStatusFilter>(() =>
    parseInitialStatus(searchParams.get("status")),
  );
  const [page, setPage] = useState(1);

  const [data, setData] = useState<LowStockListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setStatusFilter(parseInitialStatus(searchParams.get("status")));
    setPage(1);
  }, [searchParams]);

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetchLowStock({
        page,
        page_size: PAGE_SIZE,
        status_filter: statusFilter,
      });
      setData(response);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Failed to load low-stock products.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  function handleSelectFilter(nextFilter: LowStockStatusFilter) {
    setStatusFilter(nextFilter);
    setPage(1);
    if (nextFilter === "all") {
      setSearchParams({});
    } else {
      setSearchParams({ status: nextFilter });
    }
  }

  const attentionTotal = data ? data.out_of_stock_count + data.low_stock_count : 0;

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle="Low Stock"
      pageDescription="Active products at or below minimum stock levels, separating out-of-stock items."
      onSignOut={() => void handleSignOut()}
      headerActions={
        <Link
          to="/stock-in"
          className="inline-flex h-9 items-center rounded-lg bg-blue-700 px-3 text-sm font-medium text-white hover:bg-blue-800"
        >
          Record Stock In
        </Link>
      }
    >
      <div className="space-y-4">
        <div
          role="group"
          aria-label="Filter low-stock status"
          className="flex flex-wrap items-center gap-2"
        >
          <Button
            variant={statusFilter === "all" ? "primary" : "secondary"}
            size="sm"
            onClick={() => handleSelectFilter("all")}
          >
            All Attention{data ? ` (${attentionTotal})` : ""}
          </Button>
          <Button
            variant={statusFilter === "OUT_OF_STOCK" ? "primary" : "secondary"}
            size="sm"
            onClick={() => handleSelectFilter("OUT_OF_STOCK")}
          >
            Out of Stock{data ? ` (${data.out_of_stock_count})` : ""}
          </Button>
          <Button
            variant={statusFilter === "LOW_STOCK" ? "primary" : "secondary"}
            size="sm"
            onClick={() => handleSelectFilter("LOW_STOCK")}
          >
            Low Stock{data ? ` (${data.low_stock_count})` : ""}
          </Button>
        </div>

        {errorMessage ? (
          <AlertBanner variant="error" message={errorMessage} onRetry={() => void loadItems()} />
        ) : isLoading ? (
          <LoadingSkeleton rows={4} label="Loading low-stock items" />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No items in this attention category"
            description="Active products will appear here whenever their quantity reaches or falls below minimum stock level."
          />
        ) : data ? (
          <Card>
            <CardContent className="p-0">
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
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {data.items.map((item) => (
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
                          <div className="inline-flex items-center gap-3">
                            <Link
                              to={`/products/${item.id}`}
                              className="text-xs font-medium text-slate-700 hover:text-slate-950"
                            >
                              View
                            </Link>
                            <Link
                              to={`/stock-in?product_id=${item.id}`}
                              className="text-xs font-medium text-blue-700 hover:underline"
                            >
                              Stock In
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  Showing page <span className="font-medium text-slate-900">{data.page}</span> of{" "}
                  <span className="font-medium text-slate-900">{data.total_pages}</span> (
                  {data.total} total)
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={data.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={data.page >= data.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}
