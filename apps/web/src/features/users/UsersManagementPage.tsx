import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import type { UserRole } from "../../components/layout/navigation";
import {
  AlertBanner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  FormField,
  LoadingSkeleton,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import type { UserProfile } from "../auth/types";
import { createUser, listUsers, updateUser } from "./users-api";

export function UsersManagementPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [accounts, setAccounts] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create User form state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("INVENTORY_STAFF");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [createFieldError, setCreateFieldError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Deactivate dialog state
  const [pendingDeactivateUser, setPendingDeactivateUser] = useState<UserProfile | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Temporary password reset form state
  const [resetTargetUser, setResetTargetUser] = useState<UserProfile | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const loadAccounts = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await listUsers();
      setAccounts(response.items);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Failed to load user accounts.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateFieldError(null);
    setActionError(null);
    setFeedbackMessage(null);

    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim();
    if (!cleanedName) {
      setCreateFieldError("Full name is required.");
      return;
    }
    if (!cleanedEmail || !cleanedEmail.includes("@")) {
      setCreateFieldError("Provide a valid email address.");
      return;
    }
    if (temporaryPassword.length < 8) {
      setCreateFieldError("Temporary password must be at least 8 characters.");
      return;
    }

    setIsCreating(true);
    try {
      const created = await createUser({
        full_name: cleanedName,
        email: cleanedEmail,
        role,
        temporary_password: temporaryPassword,
      });
      setFullName("");
      setEmail("");
      setRole("INVENTORY_STAFF");
      setTemporaryPassword("");
      setIsCreateOpen(false);
      setFeedbackMessage(
        `Created account for ${created.full_name} (${created.email}). Password rotation is required at first sign-in.`,
      );
      await loadAccounts();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setCreateFieldError(error.message);
      } else {
        setCreateFieldError("Unable to create user account.");
      }
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRoleChange(target: UserProfile, nextRole: UserRole) {
    if (nextRole === target.role) {
      return;
    }
    setActionError(null);
    setFeedbackMessage(null);
    setUpdatingUserId(target.id);
    try {
      const updated = await updateUser(target.id, { role: nextRole });
      setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedbackMessage(
        `Updated role for ${updated.full_name} to ${
          updated.role === "ADMIN" ? "Administrator" : "Inventory Staff"
        }.`,
      );
    } catch (error) {
      if (error instanceof ApiClientError) {
        setActionError(error.message);
      } else {
        setActionError("Failed to update user role.");
      }
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleConfirmDeactivate() {
    if (!pendingDeactivateUser) {
      return;
    }
    setActionError(null);
    setFeedbackMessage(null);
    setUpdatingUserId(pendingDeactivateUser.id);
    try {
      const updated = await updateUser(pendingDeactivateUser.id, { is_active: false });
      setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setPendingDeactivateUser(null);
      setFeedbackMessage(
        `Deactivated ${updated.full_name}. All active sessions for this user have been revoked.`,
      );
    } catch (error) {
      if (error instanceof ApiClientError) {
        setActionError(error.message);
      } else {
        setActionError("Failed to deactivate user account.");
      }
      setPendingDeactivateUser(null);
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleReactivate(target: UserProfile) {
    setActionError(null);
    setFeedbackMessage(null);
    setUpdatingUserId(target.id);
    try {
      const updated = await updateUser(target.id, { is_active: true });
      setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedbackMessage(`Reactivated ${updated.full_name}.`);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setActionError(error.message);
      } else {
        setActionError("Failed to reactivate user account.");
      }
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleResetPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetTargetUser) {
      return;
    }
    setResetError(null);
    setActionError(null);
    setFeedbackMessage(null);

    if (resetPasswordInput.length < 8) {
      setResetError("Temporary password must be at least 8 characters.");
      return;
    }

    setIsResettingPassword(true);
    try {
      const updated = await updateUser(resetTargetUser.id, {
        temporary_password: resetPasswordInput,
      });
      setAccounts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedbackMessage(
        `Reset temporary password for ${updated.full_name}. Existing sessions were revoked and password change is required at next sign-in.`,
      );
      setResetTargetUser(null);
      setResetPasswordInput("");
    } catch (error) {
      if (error instanceof ApiClientError) {
        setResetError(error.message);
      } else {
        setResetError("Unable to reset temporary password.");
      }
    } finally {
      setIsResettingPassword(false);
    }
  }

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle="User Management"
      pageDescription="Manage administrator and inventory staff accounts, role assignments, and active access."
      onSignOut={() => void handleSignOut()}
      headerActions={
        <Button
          type="button"
          variant={isCreateOpen ? "secondary" : "primary"}
          size="md"
          onClick={() => {
            setIsCreateOpen((prev) => !prev);
            setCreateFieldError(null);
          }}
        >
          {isCreateOpen ? "Close New User Form" : "Add User"}
        </Button>
      }
    >
      <div className="space-y-6">
        {feedbackMessage ? <AlertBanner variant="success" message={feedbackMessage} /> : null}
        {actionError ? <AlertBanner variant="error" message={actionError} /> : null}

        {isCreateOpen ? (
          <Card>
            <CardHeader>
              <CardTitle>Create User Account</CardTitle>
              <CardDescription>
                New accounts receive a temporary password and must choose a new password on first
                sign-in.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {createFieldError ? <AlertBanner variant="error" message={createFieldError} /> : null}
              <form
                onSubmit={(event) => void handleCreateSubmit(event)}
                className="grid gap-4 md:grid-cols-2"
              >
                <FormField id="create-full-name" label="Full Name" required>
                  <input
                    id="create-full-name"
                    type="text"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="e.g. Alex Rivera"
                    required
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </FormField>

                <FormField id="create-email" label="Email Address" required>
                  <input
                    id="create-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="alex@store.local"
                    required
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </FormField>

                <FormField id="create-role" label="Role" required>
                  <select
                    id="create-role"
                    value={role}
                    onChange={(event) => setRole(event.target.value as UserRole)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="INVENTORY_STAFF">Inventory Staff</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </FormField>

                <FormField
                  id="create-temp-password"
                  label="Temporary Password"
                  required
                  helperText="Minimum 8 characters. User must rotate this password at first login."
                >
                  <input
                    id="create-temp-password"
                    type="password"
                    value={temporaryPassword}
                    onChange={(event) => setTemporaryPassword(event.target.value)}
                    minLength={8}
                    required
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </FormField>

                <div className="flex items-center gap-2 md:col-span-2">
                  <Button type="submit" variant="primary" size="md" isLoading={isCreating}>
                    Create User
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={isCreating}
                    onClick={() => {
                      setIsCreateOpen(false);
                      setCreateFieldError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}

        {resetTargetUser ? (
          <Card>
            <CardHeader>
              <CardTitle>Reset Temporary Password</CardTitle>
              <CardDescription>
                Set a new temporary password for{" "}
                <span className="font-medium text-slate-900">{resetTargetUser.full_name}</span> (
                {resetTargetUser.email}). Active sessions will be revoked immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {resetError ? <AlertBanner variant="error" message={resetError} /> : null}
              <form
                onSubmit={(event) => void handleResetPasswordSubmit(event)}
                className="flex flex-col gap-4 sm:flex-row sm:items-end"
              >
                <div className="flex-1">
                  <FormField
                    id="reset-temp-password"
                    label="New Temporary Password"
                    required
                    helperText="Minimum 8 characters. User must change it on next sign-in."
                  >
                    <input
                      id="reset-temp-password"
                      type="password"
                      value={resetPasswordInput}
                      onChange={(event) => setResetPasswordInput(event.target.value)}
                      minLength={8}
                      required
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </FormField>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" variant="primary" size="md" isLoading={isResettingPassword}>
                    Confirm Reset
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={isResettingPassword}
                    onClick={() => {
                      setResetTargetUser(null);
                      setResetPasswordInput("");
                      setResetError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Authorized Accounts</CardTitle>
            <CardDescription>
              Deactivating an account immediately revokes active sessions while preserving stock
              movement attribution.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {errorMessage ? (
              <AlertBanner
                variant="error"
                message={errorMessage}
                onRetry={() => void loadAccounts()}
              />
            ) : isLoading ? (
              <LoadingSkeleton rows={4} label="Loading user accounts" />
            ) : accounts.length === 0 ? (
              <EmptyState
                title="No user accounts found"
                description="Add an authorized Administrator or Inventory Staff account to get started."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <caption className="sr-only">User accounts</caption>
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Name
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Email
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Role
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Password
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {accounts.map((account) => {
                      const isSelf = account.id === user.id;
                      const isBusy = updatingUserId === account.id;
                      return (
                        <tr key={account.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <span>{account.full_name}</span>
                            {isSelf ? (
                              <span className="ml-2 inline-flex rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                You
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-slate-700">{account.email}</td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Role for ${account.full_name}`}
                              value={account.role}
                              disabled={isSelf || isBusy}
                              onChange={(event) =>
                                void handleRoleChange(account, event.target.value as UserRole)
                              }
                              className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            >
                              <option value="INVENTORY_STAFF">Inventory Staff</option>
                              <option value="ADMIN">Administrator</option>
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            {account.is_active ? (
                              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 ring-inset">
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-300 ring-inset">
                                Inactive
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {account.must_change_password ? "Change required" : "Set"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => {
                                  setResetTargetUser(account);
                                  setResetPasswordInput("");
                                  setResetError(null);
                                }}
                              >
                                Reset Password
                              </Button>
                              {account.is_active ? (
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  disabled={isSelf || isBusy}
                                  onClick={() => setPendingDeactivateUser(account)}
                                >
                                  Deactivate
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => void handleReactivate(account)}
                                >
                                  Reactivate
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        isOpen={pendingDeactivateUser !== null}
        title="Deactivate user account?"
        description="Deactivating this account immediately ends any active sessions and prevents sign-in. Historical stock transactions and audit records remain preserved."
        confirmLabel="Deactivate Account"
        confirmVariant="danger"
        isLoading={updatingUserId !== null && updatingUserId === pendingDeactivateUser?.id}
        onConfirm={() => void handleConfirmDeactivate()}
        onCancel={() => setPendingDeactivateUser(null)}
      />
    </AppShell>
  );
}
