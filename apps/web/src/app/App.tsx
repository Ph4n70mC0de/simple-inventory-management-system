import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";

import { AppShell, type ShellUser } from "../components/layout/AppShell";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusBadge,
} from "../components/ui";

const PHASE2_PREVIEW_USER: ShellUser = {
  fullName: "System Administrator",
  email: "admin@sims.local",
  role: "ADMIN",
};

interface RoutePlaceholderProps {
  user: ShellUser;
  pageTitle: string;
  pageDescription: string;
  milestoneNote: string;
  onSignOut: () => void;
}

function RoutePlaceholder({
  user,
  pageTitle,
  pageDescription,
  milestoneNote,
  onSignOut,
}: RoutePlaceholderProps) {
  return (
    <AppShell
      user={user}
      pageTitle={pageTitle}
      pageDescription={pageDescription}
      onSignOut={onSignOut}
      headerActions={
        <div className="flex items-center gap-2">
          <StatusBadge status="IN_STOCK" />
          <StatusBadge status="LOW_STOCK" />
          <StatusBadge status="OUT_OF_STOCK" />
        </div>
      }
    >
      <div className="space-y-4">
        <AlertBanner variant="info" title="Phase 2 UX Shell Active" message={milestoneNote} />
        <Card>
          <CardHeader>
            <CardTitle>{pageTitle}</CardTitle>
            <CardDescription>{pageDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600">
              This route is wired into the responsive SIMS navigation shell and ready for live API
              integration in upcoming implementation milestones.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

function LoginPlaceholder({ onPreviewSignIn }: { onPreviewSignIn: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign In to SIMS</CardTitle>
          <CardDescription>
            Authentication endpoints and cookie sessions will be connected in Phase 3.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AlertBanner
            variant="info"
            message="Use the preview shortcut below to inspect the Phase 2 application shell."
          />
          <Button variant="primary" className="w-full" onClick={onPreviewSignIn}>
            Continue to Dashboard Preview
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

export function AppRoutes() {
  const navigate = useNavigate();
  const [user] = useState<ShellUser>(PHASE2_PREVIEW_USER);

  const handleSignOut = () => {
    navigate("/login");
  };

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route
        path="/login"
        element={<LoginPlaceholder onPreviewSignIn={() => navigate("/dashboard")} />}
      />
      <Route
        path="/dashboard"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="Dashboard"
            pageDescription="Overview of active products, unit counts, low-stock attention items, and recent movements."
            milestoneNote="Dashboard metrics and attention tables will connect to GET /api/v1/dashboard/summary in Phase 6."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route
        path="/products"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="Products"
            pageDescription="Browse, search, filter, create, update, and archive product records."
            milestoneNote="Product CRUD and archive workflows will connect to /api/v1/products in Phase 4."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route
        path="/stock-in"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="Stock In"
            pageDescription="Record received stock and inspect recent inbound ledger movements."
            milestoneNote="Atomic stock-in transactions will connect to POST /api/v1/stock-transactions/in in Phase 5."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route
        path="/stock-out"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="Stock Out"
            pageDescription="Record released stock with server-side balance validation."
            milestoneNote="Atomic stock-out transactions will connect to POST /api/v1/stock-transactions/out in Phase 5."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route
        path="/low-stock"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="Low Stock"
            pageDescription="Monitor active items at or below minimum stock levels and out-of-stock products."
            milestoneNote="Low-stock monitoring will connect to GET /api/v1/low-stock in Phase 6."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route
        path="/reports"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="Reports"
            pageDescription="View current inventory summaries and date/type-filtered transaction reports."
            milestoneNote="Inventory and transaction reports will connect to /api/v1/reports/* in Phase 7."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route
        path="/users"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="User Management"
            pageDescription="Administrator-only management of user accounts, roles, and active status."
            milestoneNote="User administration will connect to /api/v1/users in Phase 7."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route
        path="/profile"
        element={
          <RoutePlaceholder
            user={user}
            pageTitle="My Profile"
            pageDescription="View your account details and update your password."
            milestoneNote="Profile and password management will connect to /api/v1/auth/me in Phase 3."
            onSignOut={handleSignOut}
          />
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
