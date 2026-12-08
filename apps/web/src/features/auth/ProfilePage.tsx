import { useNavigate } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui";
import { useAuth } from "./auth-context";
import { ChangePasswordForm } from "./ChangePasswordPage";

export function ProfilePage() {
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
      pageTitle="My Profile"
      pageDescription="View your account information and update your password."
      onSignOut={() => void handleSignOut()}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account Details</CardTitle>
            <CardDescription>Identity and role assigned by your administrator.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="font-medium text-slate-600">Full name</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">{user.full_name}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-600">Email address</dt>
                <dd className="mt-0.5 text-slate-900">{user.email}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-600">Role</dt>
                <dd className="mt-0.5 text-slate-900">
                  {user.role === "ADMIN" ? "Administrator" : "Inventory Staff"}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>Rotate your password at any time.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
