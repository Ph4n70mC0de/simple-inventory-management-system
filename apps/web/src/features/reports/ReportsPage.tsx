import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  FormField,
  LoadingSkeleton,
  StatusBadge,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { listProducts } from "../products/products-api";
import type { ProductRecord, ProductSortField, SortOrder } from "../products/types";
import { MovementHistoryTable } from "../stock/MovementHistoryTable";
import type { TransactionType } from "../stock/types";
import { getInventoryReport, getTransactionReport } from "./reports-api";
import type {
  InventoryReportResponse,
  InventoryReportStatus,
  TransactionReportResponse,
} from "./types";

type ReportTab = "inventory" | "transactions";

const PAGE_SIZE = 20;

export function ReportsPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ReportTab>("inventory");

  // Current Inventory Report state
  const [invSearchInput, setInvSearchInput] = useState("");
  const [invSearch, setInvSearch] = useState("");
  const [invStatus, setInvStatus] = useState<InventoryReportStatus | "">("");
  const [invSortBy, setInvSortBy] = useState<ProductSortField>("name");
  const [invSortOrder, setInvSortOrder] = useState<SortOrder>("asc");
  const [invPage, setInvPage] = useState(1);
  const [invData, setInvData] = useState<InventoryReportResponse | null>(null);
  const [invLoading, setInvLoading] = useState(true);
  const [invError, setInvError] = useState<string | null>(null);

  // Stock Transaction Report state
  const [productOptions, setProductOptions] = useState<ProductRecord[]>([]);
  const [txnDraftProductId, setTxnDraftProductId] = useState("");
  const [txnDraftType, setTxnDraftType] = useState<TransactionType | "">("");
  const [txnDraftDateFrom, setTxnDraftDateFrom] = useState("");
  const [txnDraftDateTo, setTxnDraftDateTo] = useState("");

  const [txnProductId, setTxnProductId] = useState("");
  const [txnType, setTxnType] = useState<TransactionType | "">("");
  const [txnDateFrom, setTxnDateFrom] = useState("");
  const [txnDateTo, setTxnDateTo] = useState("");
  const [txnPage, setTxnPage] = useState(1);
  const [txnValidationError, setTxnValidationError] = useState<string | null>(null);
  const [txnData, setTxnData] = useState<TransactionReportResponse | null>(null);
  const [txnLoading, setTxnLoading] = useState(false);
  const [txnError, setTxnError] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    setInvLoading(true);
    setInvError(null);
    try {
      const response = await getInventoryReport({
        page: invPage,
        page_size: PAGE_SIZE,
        search: invSearch,
        stock_status: invStatus,
        sort_by: invSortBy,
        sort_order: invSortOrder,
      });
      setInvData(response);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setInvError(error.message);
      } else {
        setInvError("Failed to load current inventory report.");
      }
    } finally {
      setInvLoading(false);
    }
  }, [invPage, invSearch, invStatus, invSortBy, invSortOrder]);

  const loadTransactions = useCallback(async () => {
    setTxnLoading(true);
    setTxnError(null);
    try {
      const response = await getTransactionReport({
        page: txnPage,
        page_size: PAGE_SIZE,
        product_id: txnProductId || undefined,
        transaction_type: txnType,
        date_from: txnDateFrom || undefined,
        date_to: txnDateTo || undefined,
      });
      setTxnData(response);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setTxnError(error.message);
      } else {
        setTxnError("Failed to load stock transaction report.");
      }
    } finally {
      setTxnLoading(false);
    }
  }, [txnPage, txnProductId, txnType, txnDateFrom, txnDateTo]);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  useEffect(() => {
    if (activeTab === "transactions") {
      void loadTransactions();
    }
  }, [activeTab, loadTransactions]);

  useEffect(() => {
    if (activeTab !== "transactions" || productOptions.length > 0) {
      return;
    }
    let isCancelled = false;
    async function loadOptions() {
      try {
        const result = await listProducts({ active_filter: "all", page: 1, page_size: 100 });
        if (!isCancelled) {
          setProductOptions(result.items);
        }
      } catch {
        // Leave product filter optional if dropdown fetch fails
      }
    }
    void loadOptions();
    return () => {
      isCancelled = true;
    };
  }, [activeTab, productOptions.length]);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  function handleInventorySearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInvPage(1);
    setInvSearch(invSearchInput.trim());
  }

  function handleInventoryReset() {
    setInvSearchInput("");
    setInvSearch("");
    setInvStatus("");
    setInvSortBy("name");
    setInvSortOrder("asc");
    setInvPage(1);
  }

  function handleTransactionFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (txnDraftDateFrom && txnDraftDateTo && txnDraftDateFrom > txnDraftDateTo) {
      setTxnValidationError("Start date cannot be after end date.");
      return;
    }
    setTxnValidationError(null);
    setTxnPage(1);
    setTxnProductId(txnDraftProductId);
    setTxnType(txnDraftType);
    setTxnDateFrom(txnDraftDateFrom);
    setTxnDateTo(txnDraftDateTo);
  }

  function handleTransactionReset() {
    setTxnDraftProductId("");
    setTxnDraftType("");
    setTxnDraftDateFrom("");
    setTxnDraftDateTo("");
    setTxnProductId("");
    setTxnType("");
    setTxnDateFrom("");
    setTxnDateTo("");
    setTxnPage(1);
    setTxnValidationError(null);
  }

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle="Reports"
      pageDescription="Review current active inventory balances and period-filtered stock movement totals."
      onSignOut={() => void handleSignOut()}
    >
      <div className="space-y-6">
        <div
          role="tablist"
          aria-label="Report views"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1"
        >
          <button
            type="button"
            role="tab"
            id="tab-inventory-report"
            aria-selected={activeTab === "inventory"}
            aria-controls="panel-inventory-report"
            onClick={() => setActiveTab("inventory")}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "inventory"
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            Current Inventory Report
          </button>
          <button
            type="button"
            role="tab"
            id="tab-transaction-report"
            aria-selected={activeTab === "transactions"}
            aria-controls="panel-transaction-report"
            onClick={() => setActiveTab("transactions")}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "transactions"
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            Stock Transaction Report
          </button>
        </div>

        {activeTab === "inventory" ? (
          <div
            role="tabpanel"
            id="panel-inventory-report"
            aria-labelledby="tab-inventory-report"
            className="space-y-6"
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Card>
                <CardHeader>
                  <CardDescription>Matching Active Products</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {invData ? invData.summary.total_matching_products : "--"}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Total Units on Hand</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {invData ? invData.summary.total_quantity_on_hand : "--"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-600">Combined unit count (not currency)</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>In Stock</CardDescription>
                  <CardTitle className="text-2xl text-emerald-700 tabular-nums">
                    {invData ? invData.summary.in_stock_count : "--"}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Low Stock</CardDescription>
                  <CardTitle className="text-2xl text-amber-700 tabular-nums">
                    {invData ? invData.summary.low_stock_count : "--"}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Out of Stock</CardDescription>
                  <CardTitle className="text-2xl text-red-700 tabular-nums">
                    {invData ? invData.summary.out_of_stock_count : "--"}
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Active Inventory Filters</CardTitle>
                <CardDescription>
                  Filter current active products by search term, stock status, and sort order.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleInventorySearchSubmit}
                  className="grid gap-4 md:grid-cols-2 lg:grid-cols-5"
                >
                  <FormField id="inv-report-search" label="Search">
                    <input
                      id="inv-report-search"
                      type="text"
                      value={invSearchInput}
                      onChange={(event) => setInvSearchInput(event.target.value)}
                      placeholder="SKU, name, or category"
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </FormField>

                  <FormField id="inv-report-status" label="Stock Status">
                    <select
                      id="inv-report-status"
                      value={invStatus}
                      onChange={(event) => {
                        setInvStatus(event.target.value as InventoryReportStatus | "");
                        setInvPage(1);
                      }}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="">All statuses</option>
                      <option value="IN_STOCK">In Stock</option>
                      <option value="LOW_STOCK">Low Stock</option>
                      <option value="OUT_OF_STOCK">Out of Stock</option>
                    </select>
                  </FormField>

                  <FormField id="inv-report-sort-by" label="Sort By">
                    <select
                      id="inv-report-sort-by"
                      value={invSortBy}
                      onChange={(event) => {
                        setInvSortBy(event.target.value as ProductSortField);
                        setInvPage(1);
                      }}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="name">Product Name</option>
                      <option value="sku">SKU</option>
                      <option value="quantity_on_hand">Quantity on Hand</option>
                      <option value="minimum_stock_level">Minimum Stock Level</option>
                    </select>
                  </FormField>

                  <FormField id="inv-report-sort-order" label="Sort Order">
                    <select
                      id="inv-report-sort-order"
                      value={invSortOrder}
                      onChange={(event) => {
                        setInvSortOrder(event.target.value as SortOrder);
                        setInvPage(1);
                      }}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="asc">Ascending</option>
                      <option value="desc">Descending</option>
                    </select>
                  </FormField>

                  <div className="flex items-end gap-2">
                    <Button type="submit" variant="primary" size="md">
                      Apply
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={handleInventoryReset}
                    >
                      Reset
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Current Active Inventory Balances</CardTitle>
                <CardDescription>
                  Reconciles directly with active product balances in PostgreSQL.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {invError ? (
                  <AlertBanner
                    variant="error"
                    message={invError}
                    onRetry={() => void loadInventory()}
                  />
                ) : invLoading ? (
                  <LoadingSkeleton rows={5} label="Loading inventory report" />
                ) : !invData || invData.items.length === 0 ? (
                  <EmptyState
                    title="No matching active products"
                    description="Adjust the search or stock-status filter, or add active products in the catalogue."
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                        <caption className="sr-only">Current active inventory report</caption>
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
                            <th scope="col" className="px-4 py-3">
                              Unit
                            </th>
                            <th scope="col" className="px-4 py-3 text-right">
                              Quantity on Hand
                            </th>
                            <th scope="col" className="px-4 py-3 text-right">
                              Minimum Level
                            </th>
                            <th scope="col" className="px-4 py-3">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {invData.items.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-mono text-xs text-slate-700">
                                {item.sku}
                              </td>
                              <td className="px-4 py-3 font-medium text-slate-900">
                                <Link
                                  to={`/products/${item.id}`}
                                  className="text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
                                >
                                  {item.name}
                                </Link>
                              </td>
                              <td className="px-4 py-3 text-slate-600">{item.category ?? "—"}</td>
                              <td className="px-4 py-3 text-slate-700">{item.unit}</td>
                              <td className="px-4 py-3 text-right font-medium text-slate-900 tabular-nums">
                                {item.quantity_on_hand}
                              </td>
                              <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                                {item.minimum_stock_level}
                              </td>
                              <td className="px-4 py-3">
                                <StatusBadge status={item.stock_status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {invData.total_pages > 1 ? (
                      <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-slate-600">
                        <span>
                          Page {invData.page} of {invData.total_pages} ({invData.total} total)
                        </span>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={invData.page <= 1}
                            onClick={() => setInvPage((prev) => Math.max(1, prev - 1))}
                          >
                            Previous
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={invData.page >= invData.total_pages}
                            onClick={() =>
                              setInvPage((prev) => Math.min(invData.total_pages, prev + 1))
                            }
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div
            role="tabpanel"
            id="panel-transaction-report"
            aria-labelledby="tab-transaction-report"
            className="space-y-6"
          >
            <Card>
              <CardHeader>
                <CardTitle>Transaction Period Filters</CardTitle>
                <CardDescription>
                  Filter stock-in and stock-out history by UTC date range, product, and movement
                  type.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {txnValidationError ? (
                  <AlertBanner variant="error" message={txnValidationError} />
                ) : null}
                <form
                  onSubmit={handleTransactionFilterSubmit}
                  className="grid gap-4 md:grid-cols-2 lg:grid-cols-5"
                >
                  <FormField id="txn-report-date-from" label="Date From">
                    <input
                      id="txn-report-date-from"
                      type="date"
                      value={txnDraftDateFrom}
                      onChange={(event) => setTxnDraftDateFrom(event.target.value)}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </FormField>

                  <FormField id="txn-report-date-to" label="Date To">
                    <input
                      id="txn-report-date-to"
                      type="date"
                      value={txnDraftDateTo}
                      onChange={(event) => setTxnDraftDateTo(event.target.value)}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </FormField>

                  <FormField id="txn-report-product" label="Product">
                    <select
                      id="txn-report-product"
                      value={txnDraftProductId}
                      onChange={(event) => setTxnDraftProductId(event.target.value)}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="">All products</option>
                      {productOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.sku} — {option.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="txn-report-type" label="Movement Type">
                    <select
                      id="txn-report-type"
                      value={txnDraftType}
                      onChange={(event) =>
                        setTxnDraftType(event.target.value as TransactionType | "")
                      }
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="">All types</option>
                      <option value="STOCK_IN">Stock In</option>
                      <option value="STOCK_OUT">Stock Out</option>
                    </select>
                  </FormField>

                  <div className="flex items-end gap-2">
                    <Button type="submit" variant="primary" size="md">
                      Apply Filters
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={handleTransactionReset}
                    >
                      Reset
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader>
                  <CardDescription>Total Movements</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">
                    {txnData ? txnData.summary.total_transactions : "--"}
                  </CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Total Stock In</CardDescription>
                  <CardTitle className="text-2xl text-emerald-700 tabular-nums">
                    {txnData ? txnData.summary.total_stock_in_quantity : "--"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-600">
                    {txnData ? `${txnData.summary.stock_in_count} stock-in records` : "Unit total"}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Total Stock Out</CardDescription>
                  <CardTitle className="text-2xl text-amber-700 tabular-nums">
                    {txnData ? txnData.summary.total_stock_out_quantity : "--"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-600">
                    {txnData
                      ? `${txnData.summary.stock_out_count} stock-out records`
                      : "Unit total"}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardDescription>Net Unit Change</CardDescription>
                  <CardTitle className="text-2xl text-slate-900 tabular-nums">
                    {txnData ? txnData.summary.net_quantity_change : "--"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-600">Stock In minus Stock Out</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Filtered Stock Movements</CardTitle>
                <CardDescription>
                  Immutable ledger records matching the selected filters and period totals.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <MovementHistoryTable
                  data={txnData}
                  isLoading={txnLoading}
                  errorMessage={txnError}
                  onRetry={() => void loadTransactions()}
                  onPageChange={(nextPage) => setTxnPage(nextPage)}
                />
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
