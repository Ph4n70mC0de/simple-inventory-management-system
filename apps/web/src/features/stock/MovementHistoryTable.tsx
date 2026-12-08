import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Link } from "react-router-dom";

import { AlertBanner, Button, EmptyState, LoadingSkeleton } from "../../components/ui";
import type { StockTransactionListResponse } from "./types";

export interface MovementHistoryTableProps {
  data: StockTransactionListResponse | null;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry?: () => void;
  onPageChange?: (page: number) => void;
  hideProductColumn?: boolean;
}

function formatTimestamp(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  return parsed.toLocaleString();
}

export function MovementHistoryTable({
  data,
  isLoading,
  errorMessage,
  onRetry,
  onPageChange,
  hideProductColumn = false,
}: MovementHistoryTableProps) {
  if (errorMessage) {
    return <AlertBanner variant="error" message={errorMessage} onRetry={onRetry} />;
  }

  if (isLoading) {
    return <LoadingSkeleton rows={4} label="Loading stock movements" />;
  }

  if (!data || data.items.length === 0) {
    return (
      <EmptyState
        title="No stock movements recorded"
        description="Stock-in and stock-out transactions will appear here once posted."
      />
    );
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">
                Date & Time
              </th>
              {!hideProductColumn ? (
                <th scope="col" className="px-4 py-3">
                  Product
                </th>
              ) : null}
              <th scope="col" className="px-4 py-3">
                Type
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Quantity
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Balance
              </th>
              <th scope="col" className="px-4 py-3">
                Note
              </th>
              <th scope="col" className="px-4 py-3">
                Performed By
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {data.items.map((txn) => {
              const isIn = txn.transaction_type === "STOCK_IN";
              return (
                <tr key={txn.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                    {formatTimestamp(txn.created_at)}
                  </td>
                  {!hideProductColumn ? (
                    <td className="px-4 py-3">
                      <Link
                        to={`/products/${txn.product.id}`}
                        className="font-medium text-blue-700 hover:underline"
                      >
                        {txn.product.name}
                      </Link>
                      <span className="block font-mono text-xs text-slate-500">
                        {txn.product.sku}
                        {!txn.product.is_active ? " (Archived)" : ""}
                      </span>
                    </td>
                  ) : null}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={[
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                        isIn
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-200 bg-amber-50 text-amber-800",
                      ].join(" ")}
                    >
                      {isIn ? (
                        <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ArrowUpFromLine className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isIn ? "Stock In" : "Stock Out"}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                    {isIn ? "+" : "-"}
                    {txn.quantity} {txn.product.unit}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-slate-600 tabular-nums">
                    {txn.quantity_before} →{" "}
                    <span className="font-semibold text-slate-900">{txn.quantity_after}</span>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-slate-600">{txn.reference_note ?? "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                    {txn.performed_by.full_name}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {onPageChange ? (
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
              onClick={() => onPageChange(Math.max(1, data.page - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={data.page >= data.total_pages}
              onClick={() => onPageChange(data.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
