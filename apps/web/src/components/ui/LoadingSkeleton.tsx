export interface LoadingSkeletonProps {
  rows?: number;
  label?: string;
}

export function LoadingSkeleton({ rows = 4, label = "Loading content" }: LoadingSkeletonProps) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-12 w-full animate-pulse rounded-lg border border-slate-200 bg-slate-200/70"
        />
      ))}
    </div>
  );
}
