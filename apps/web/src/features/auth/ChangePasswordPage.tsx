import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "./auth-context";

export interface ChangePasswordFormProps {
  isMandatory?: boolean;
  onSuccessRedirect?: string;
}

export function ChangePasswordForm({
  isMandatory = false,
  onSuccessRedirect,
}: ChangePasswordFormProps) {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    const nextErrors: {
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
    } = {};

    if (!currentPassword) {
      nextErrors.currentPassword = "Current password is required.";
    }
    if (newPassword.length < 8) {
      nextErrors.newPassword = "New password must be at least 8 characters.";
    } else if (newPassword === currentPassword) {
      nextErrors.newPassword = "New password must differ from current password.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await updatePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage("Password updated successfully.");
      if (onSuccessRedirect) {
        navigate(onSuccessRedirect, { replace: true });
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError("Unable to update password right now.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {isMandatory ? (
        <AlertBanner
          variant="warning"
          title="Password change required"
          message="Your account was provisioned with a temporary password. Set a new password before accessing inventory records."
        />
      ) : null}

      {serverError ? <AlertBanner variant="error" message={serverError} /> : null}
      {successMessage ? <AlertBanner variant="success" message={successMessage} /> : null}

      <FormField
        id="current-password"
        label="Current password"
        required
        error={fieldErrors.currentPassword}
      >
        <input
          id="current-password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          aria-invalid={fieldErrors.currentPassword ? "true" : undefined}
          aria-describedby={fieldErrors.currentPassword ? "current-password-error" : undefined}
          className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
        />
      </FormField>

      <FormField
        id="new-password"
        label="New password"
        required
        helperText="Minimum 8 characters."
        error={fieldErrors.newPassword}
      >
        <input
          id="new-password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          aria-invalid={fieldErrors.newPassword ? "true" : undefined}
          aria-describedby={fieldErrors.newPassword ? "new-password-error" : "new-password-helper"}
          className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
        />
      </FormField>

      <FormField
        id="confirm-password"
        label="Confirm new password"
        required
        error={fieldErrors.confirmPassword}
      >
        <input
          id="confirm-password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          aria-invalid={fieldErrors.confirmPassword ? "true" : undefined}
          aria-describedby={fieldErrors.confirmPassword ? "confirm-password-error" : undefined}
          className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
        />
      </FormField>

      <Button type="submit" variant="primary" isLoading={isSubmitting}>
        Save Password
      </Button>
    </form>
  );
}

export function ChangePasswordPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Update Password</CardTitle>
          <CardDescription>
            {user ? `Signed in as ${user.email}` : "Set a new password for your account."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ChangePasswordForm
            isMandatory={Boolean(user?.must_change_password)}
            onSuccessRedirect="/dashboard"
          />
          <Button variant="ghost" className="w-full" onClick={handleSignOut}>
            Sign Out
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
