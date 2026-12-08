import type { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";

import { AlertBanner, Card, CardContent, LoadingSkeleton } from "../../components/ui";
import { useAuth } from "./auth-context";

export interface RequireAuthProps {
  allowPasswordChangeOnly?: boolean;
  children: ReactNode;
}

export function RequireAuth({ allowPasswordChangeOnly = false, children }: RequireAuthProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <LoadingSkeleton rows={4} label="Checking authentication session" />
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.must_change_password && !allowPasswordChangeOnly) {
    return <Navigate to="/change-password" replace />;
  }

  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (!user || user.role !== "ADMIN") {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <Card>
          <CardContent className="space-y-4">
            <AlertBanner
              variant="error"
              title="Access Denied"
              message="Administrator permissions are required to view User Management."
            />
            <Link
              to="/dashboard"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Return to Dashboard
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  return <>{children}</>;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-md px-6 py-12">
        <LoadingSkeleton rows={3} label="Checking authentication session" />
      </main>
    );
  }

  if (user) {
    return <Navigate to={user.must_change_password ? "/change-password" : "/dashboard"} replace />;
  }

  return <>{children}</>;
}
