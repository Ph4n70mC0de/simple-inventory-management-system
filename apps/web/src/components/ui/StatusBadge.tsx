import { AlertTriangle, Archive, CheckCircle2, XCircle } from "lucide-react";

export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "ARCHIVED";

export interface StatusBadgeProps {
  status: StockStatus;
  className?: string;
}

const STATUS_META: Record<
  StockStatus,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  IN_STOCK: {
    label: "In Stock",
    classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
    Icon: CheckCircle2,
  },
  LOW_STOCK: {
    label: "Low Stock",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    Icon: AlertTriangle,
  },
  OUT_OF_STOCK: {
    label: "Out of Stock",
    classes: "bg-red-50 text-red-800 border-red-200",
    Icon: XCircle,
  },
  ARCHIVED: {
    label: "Archived",
    classes: "bg-slate-100 text-slate-700 border-slate-300",
    Icon: Archive,
  },
};

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const { label, classes, Icon } = STATUS_META[status];

  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        classes,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
