import { useCallback, useEffect, useState } from "react";
import { PackagePlus, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  EmptyState,
  LoadingSkeleton,
  StatusBadge,
  type StockStatus,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { listProducts } from "./products-api";
import type { ActiveFilter, ProductListResponse, ProductSortField, SortOrder } from "./types";

const PAGE_SIZE = 10;

export function ProductsListPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("active");
  const [stockStatus, setStockStatus] = useState<StockStatus | "">("");
  const [sortBy, setSortBy] = useState<ProductSortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<ProductListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await listProducts({
        page,
        page_size: PAGE_SIZE,
        search,
        active_filter: activeFilter,
        stock_status: stockStatus,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      setData(response);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Failed to load products. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeFilter, page, search, sortBy, sortOrder, stockStatus]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle="Products"
      pageDescription="Browse, search, filter, add, and update inventory product records."
      onSignOut={() => void handleSignOut()}
      headerActions={
        <Link
          to="/products/new"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white shadow-xs hover:bg-blue-800"
        >
          <PackagePlus className="h-4 w-4" aria-hidden="true" />
          <span>Add Product</span>
        </Link>
      }
    >
      <div className="space-y-4">
        <Card>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-4">
              <div>
                <label
                  htmlFor="products-search"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Search SKU, name, or category
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="products-search"
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search products..."
                    className="block h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="products-active-filter"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Record state
                </label>
                <select
                  id="products-active-filter"
                  value={activeFilter}
                  onChange={(e) => {
                    setActiveFilter(e.target.value as ActiveFilter);
                    setPage(1);
                  }}
                  className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="active">Active products</option>
                  <option value="archived">Archived products</option>
                  <option value="all">All products</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="products-status-filter"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Stock status
                </label>
                <select
                  id="products-status-filter"
                  value={stockStatus}
                  onChange={(e) => {
                    setStockStatus(e.target.value as StockStatus | "");
                    setPage(1);
                  }}
                  className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="">All statuses</option>
                  <option value="IN_STOCK">In Stock</option>
                  <option value="LOW_STOCK">Low Stock</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="products-sort"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Sort by
                </label>
                <select
                  id="products-sort"
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split(":") as [
                      ProductSortField,
                      SortOrder,
                    ];
                    setSortBy(field);
                    setSortOrder(order);
                    setPage(1);
                  }}
                  className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="name:asc">Name (A-Z)</option>
                  <option value="name:desc">Name (Z-A)</option>
                  <option value="sku:asc">SKU (A-Z)</option>
                  <option value="quantity_on_hand:asc">Quantity (Low-High)</option>
                  <option value="quantity_on_hand:desc">Quantity (High-Low)</option>
                  <option value="updated_at:desc">Recently Updated</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {errorMessage ? (
          <AlertBanner variant="error" message={errorMessage} onRetry={() => void loadProducts()} />
        ) : null}

        {isLoading ? (
          <LoadingSkeleton rows={5} label="Loading products" />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            title="No matching products found"
            description="Add your first product record or adjust your search and filter selections."
            action={
              <Link
                to="/products/new"
                className="inline-flex h-10 items-center rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
              >
                Add Product
              </Link>
            }
          />
        ) : data ? (
          <Card>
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
                    <th scope="col" className="px-4 py-3">
                      Category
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
                  {data.items.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        {product.sku}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/products/${product.id}`}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          {product.name}
                        </Link>
                        <span className="block text-xs text-slate-500">Unit: {product.unit}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{product.category ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900 tabular-nums">
                        {product.quantity_on_hand}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                        {product.minimum_stock_level}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={product.stock_status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-3">
                          <Link
                            to={`/products/${product.id}`}
                            className="text-xs font-medium text-slate-700 hover:text-slate-950"
                          >
                            View
                          </Link>
                          {product.is_active ? (
                            <Link
                              to={`/products/${product.id}/edit`}
                              className="text-xs font-medium text-blue-700 hover:text-blue-900"
                            >
                              Edit
                            </Link>
                          ) : null}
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
                <span className="font-medium text-slate-900">{data.total_pages}</span> ({data.total}{" "}
                total)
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
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}
