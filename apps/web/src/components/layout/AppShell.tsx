import { type ReactNode, useEffect, useState } from "react";
import { Box, LogOut, Menu, X } from "lucide-react";
import { NavLink } from "react-router-dom";

import { getVisibleNavGroups, type UserRole } from "./navigation";

export interface ShellUser {
  fullName: string;
  email: string;
  role: UserRole;
}

export interface AppShellProps {
  user: ShellUser;
  pageTitle: string;
  pageDescription?: string;
  headerActions?: ReactNode;
  onSignOut: () => void;
  children: ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Administrator",
  INVENTORY_STAFF: "Inventory Staff",
};

interface SidebarContentProps {
  user: ShellUser;
  onNavigate?: () => void;
  onSignOut: () => void;
}

function SidebarContent({ user, onNavigate, onSignOut }: SidebarContentProps) {
  const visibleGroups = getVisibleNavGroups(user.role);

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white">
          <Box className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <span className="block text-sm font-bold tracking-tight text-slate-900">SIMS</span>
          <span className="block text-xs text-slate-500">Inventory System</span>
        </div>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => (
          <div key={group.id}>
            <p className="px-3 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              {group.label}
            </p>
            <ul className="mt-1.5 space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        [
                          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-blue-50 text-blue-800"
                            : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                        ].join(" ")
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
          <p className="truncate text-xs text-slate-600">{user.email}</p>
          <span className="mt-1.5 inline-block rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-800">
            {ROLE_LABELS[user.role]}
          </span>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  pageTitle,
  pageDescription,
  headerActions,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <div className="flex min-h-screen">
        <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200">
          <SidebarContent user={user} onSignOut={onSignOut} />
        </aside>

        {mobileNavOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              aria-hidden="true"
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileNavOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl"
            >
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="absolute top-3.5 right-3 rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              <SidebarContent
                user={user}
                onNavigate={() => setMobileNavOpen(false)}
                onSignOut={onSignOut}
              />
            </div>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  aria-expanded={mobileNavOpen}
                  onClick={() => setMobileNavOpen(true)}
                  className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-slate-900">{pageTitle}</h1>
                  {pageDescription ? (
                    <p className="mt-0.5 text-sm text-slate-600">{pageDescription}</p>
                  ) : null}
                </div>
              </div>

              {headerActions ? (
                <div className="flex flex-wrap items-center gap-2">{headerActions}</div>
              ) : null}
            </div>
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
