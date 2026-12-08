import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

import { Button } from "./Button";

export type AlertVariant = "error" | "warning" | "success" | "info";

export interface AlertBannerProps {
  variant?: AlertVariant;
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

const ALERT_STYLES: Record<AlertVariant, { container: string; Icon: typeof AlertCircle }> = {
  error: {
    container: "border-red-200 bg-red-50 text-red-900",
    Icon: AlertCircle,
  },
  warning: {
    container: "border-amber-200 bg-amber-50 text-amber-900",
    Icon: AlertTriangle,
  },
  success: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-900",
    Icon: CheckCircle2,
  },
  info: {
    container: "border-sky-200 bg-sky-50 text-sky-900",
    Icon: Info,
  },
};

export function AlertBanner({
  variant = "info",
  title,
  message,
  onRetry,
  retryLabel = "Retry",
  className = "",
}: AlertBannerProps) {
  const { container, Icon } = ALERT_STYLES[variant];
  const role = variant === "error" || variant === "warning" ? "alert" : "status";

  return (
    <div
      role={role}
      className={[
        "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between",
        container,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-0.5 text-sm">
          {title ? <p className="font-semibold">{title}</p> : null}
          <p>{message}</p>
        </div>
      </div>

      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0 self-start">
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
