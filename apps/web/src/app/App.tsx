import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";

import { AppShell } from "../components/layout/AppShell";
import {
  AlertBanner,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusBadge,
} from "../components/ui";
import { useAuth } from "../features/auth/auth-context";
import { AuthProvider } from "../features/auth/AuthProvider";
import { ChangePasswordPage } from "../features/auth/ChangePasswordPage";
import { LoginPage } from "../features/auth/LoginPage";
import { ProfilePage } from "../features/auth/ProfilePage";
import { GuestOnly, RequireAdmin, RequireAuth } from "../features/auth/RouteGuards";
import type { UserProfile } from "../features/auth/types";
import { ProductCreatePage } from "../features/products/ProductCreatePage";
import { ProductDetailPage } from "../features/products/ProductDetailPage";
import { ProductEditPage } from "../features/products/ProductEditPage";
import { ProductsListPage } from "../features/products/ProductsListPage";

interface ProtectedPlaceholderProps {
  pageTitle: string;
  pageDescription: string;
  milestoneNote: string;
}

function ProtectedPlaceholder({
  pageTitle,
  pageDescription,
  milestoneNote,
}: ProtectedPlaceholderProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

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
      pageTitle={pageTitle}
      pageDescription={pageDescription}
      onSignOut={() => void handleSignOut()}
      headerActions={
        <div className="flex items-center gap-2">
          <StatusBadge status="IN_STOCK" />
          <StatusBadge status="LOW_STOCK" />
          <StatusBadge status="OUT_OF_STOCK" />
        </div>
      }
    >
      <div className="space-y-4">
        <AlertBanner variant="info" title="Authenticated Shell" message={milestoneNote} />
        <Card>
          <CardHeader>
            <CardTitle>{pageTitle}</CardTitle>
            <CardDescription>{pageDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600">
              Signed in as <span className="font-medium text-slate-900">{user.full_name}</span> (
              {user.role}).
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export interface AppRoutesProps {
  initialUser?: UserProfile | null;
  skipInitialFetch?: boolean;
}

export function AppRoutes({ initialUser = null, skipInitialFetch = false }: AppRoutesProps) {
  return (
    <AuthProvider initialUser={initialUser} skipInitialFetch={skipInitialFetch}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/login"
          element={
            <GuestOnly>
              <LoginPage />
            </GuestOnly>
          }
        />
        <Route
          path="/change-password"
          element={
            <RequireAuth allowPasswordChangeOnly>
              <ChangePasswordPage />
            </RequireAuth>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <ProtectedPlaceholder
                pageTitle="Dashboard"
                pageDescription="Overview of active products, unit counts, low-stock attention items, and recent movements."
                milestoneNote="Dashboard metrics and attention tables will connect to GET /api/v1/dashboard/summary in Phase 6."
              />
            </RequireAuth>
          }
        />
        <Route
          path="/products"
          element={
            <RequireAuth>
              <ProductsListPage />
            </RequireAuth>
          }
        />
        <Route
          path="/products/new"
          element={
            <RequireAuth>
              <ProductCreatePage />
            </RequireAuth>
          }
        />
        <Route
          path="/products/:productId"
          element={
            <RequireAuth>
              <ProductDetailPage />
            </RequireAuth>
          }
        />
        <Route
          path="/products/:productId/edit"
          element={
            <RequireAuth>
              <ProductEditPage />
            </RequireAuth>
          }
        />
        <Route
          path="/stock-in"
          element={
            <RequireAuth>
              <ProtectedPlaceholder
                pageTitle="Stock In"
                pageDescription="Record received stock and inspect recent inbound ledger movements."
                milestoneNote="Atomic stock-in transactions will connect to POST /api/v1/stock-transactions/in in Phase 5."
              />
            </RequireAuth>
          }
        />
        <Route
          path="/stock-out"
          element={
            <RequireAuth>
              <ProtectedPlaceholder
                pageTitle="Stock Out"
                pageDescription="Record released stock with server-side balance validation."
                milestoneNote="Atomic stock-out transactions will connect to POST /api/v1/stock-transactions/out in Phase 5."
              />
            </RequireAuth>
          }
        />
        <Route
          path="/low-stock"
          element={
            <RequireAuth>
              <ProtectedPlaceholder
                pageTitle="Low Stock"
                pageDescription="Monitor active items at or below minimum stock levels and out-of-stock products."
                milestoneNote="Low-stock monitoring will connect to GET /api/v1/low-stock in Phase 6."
              />
            </RequireAuth>
          }
        />
        <Route
          path="/reports"
          element={
            <RequireAuth>
              <ProtectedPlaceholder
                pageTitle="Reports"
                pageDescription="View current inventory summaries and date/type-filtered transaction reports."
                milestoneNote="Inventory and transaction reports will connect to /api/v1/reports/* in Phase 7."
              />
            </RequireAuth>
          }
        />
        <Route
          path="/users"
          element={
            <RequireAuth>
              <RequireAdmin>
                <ProtectedPlaceholder
                  pageTitle="User Management"
                  pageDescription="Administrator-only management of user accounts, roles, and active status."
                  milestoneNote="Full user creation, role updates, and deactivation UI will be completed in Phase 7."
                />
              </RequireAdmin>
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
