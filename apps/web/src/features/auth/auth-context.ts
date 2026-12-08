import { createContext, useContext } from "react";

import type { ChangePasswordPayload, LoginCredentials, UserProfile } from "./types";

export interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  signIn: (credentials: LoginCredentials) => Promise<UserProfile>;
  signOut: () => Promise<void>;
  updatePassword: (payload: ChangePasswordPayload) => Promise<UserProfile>;
  refreshUser: () => Promise<UserProfile | null>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
