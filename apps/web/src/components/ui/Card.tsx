import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({ className = "", children, ...rest }: CardProps) {
  return (
    <div
      className={["rounded-xl border border-slate-200 bg-white shadow-xs", className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = "", children, ...rest }: CardProps) {
  return (
    <div
      className={["border-b border-slate-100 px-5 py-4", className].filter(Boolean).join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className = "", children, ...rest }: CardProps) {
  return (
    <h2
      className={["text-base font-semibold text-slate-900", className].filter(Boolean).join(" ")}
      {...rest}
    >
      {children}
    </h2>
  );
}

export function CardDescription({ className = "", children, ...rest }: CardProps) {
  return (
    <p className={["mt-1 text-sm text-slate-600", className].filter(Boolean).join(" ")} {...rest}>
      {children}
    </p>
  );
}

export function CardContent({ className = "", children, ...rest }: CardProps) {
  return (
    <div className={["p-5", className].filter(Boolean).join(" ")} {...rest}>
      {children}
    </div>
  );
}
