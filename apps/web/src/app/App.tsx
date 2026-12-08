import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider } from "../features/auth/AuthProvider";
import { ChangePasswordPage } from "../features/auth/ChangePasswordPage";
import { LoginPage } from "../features/auth/LoginPage";
import { ProfilePage } from "../features/auth/ProfilePage";
import { GuestOnly, RequireAdmin, RequireAuth } from "../features/auth/RouteGuards";
import type { UserProfile } from "../features/auth/types";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { LowStockPage } from "../features/low-stock/LowStockPage";
import { ProductCreatePage } from "../features/products/ProductCreatePage";
import { ProductDetailPage } from "../features/products/ProductDetailPage";
import { ProductEditPage } from "../features/products/ProductEditPage";
import { ProductsListPage } from "../features/products/ProductsListPage";
import { ReportsPage } from "../features/reports/ReportsPage";
import { StockMovementPage } from "../features/stock/StockMovementPage";
import { UsersManagementPage } from "../features/users/UsersManagementPage";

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
              <DashboardPage />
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
              <StockMovementPage mode="STOCK_IN" />
            </RequireAuth>
          }
        />
        <Route
          path="/stock-out"
          element={
            <RequireAuth>
              <StockMovementPage mode="STOCK_OUT" />
            </RequireAuth>
          }
        />
        <Route
          path="/low-stock"
          element={
            <RequireAuth>
              <LowStockPage />
            </RequireAuth>
          }
        />
        <Route
          path="/reports"
          element={
            <RequireAuth>
              <ReportsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/users"
          element={
            <RequireAuth>
              <RequireAdmin>
                <UsersManagementPage />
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
