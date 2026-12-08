import { type ReactNode, useCallback, useEffect, useState } from "react";

import { ApiClientError } from "../../lib/api-client";
import { changePassword, fetchCurrentUser, loginWithCredentials, logoutSession } from "./auth-api";
import { AuthContext } from "./auth-context";
import type { ChangePasswordPayload, LoginCredentials, UserProfile } from "./types";

export interface AuthProviderProps {
  initialUser?: UserProfile | null;
  skipInitialFetch?: boolean;
  children: ReactNode;
}

export function AuthProvider({
  initialUser = null,
  skipInitialFetch = false,
  children,
}: AuthProviderProps) {
  const [user, setUser] = useState<UserProfile | null>(initialUser);
  const [isLoading, setIsLoading] = useState<boolean>(!skipInitialFetch && initialUser === null);

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const profile = await fetchCurrentUser();
      setUser(profile);
      return profile;
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setUser(null);
        return null;
      }
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (skipInitialFetch || initialUser !== null) {
      return;
    }
    void refreshUser();
  }, [initialUser, refreshUser, skipInitialFetch]);

  const signIn = useCallback(async (credentials: LoginCredentials): Promise<UserProfile> => {
    const profile = await loginWithCredentials(credentials);
    setUser(profile);
    return profile;
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    try {
      await logoutSession();
    } finally {
      setUser(null);
    }
  }, []);

  const updatePassword = useCallback(
    async (payload: ChangePasswordPayload): Promise<UserProfile> => {
      const updated = await changePassword(payload);
      setUser(updated);
      return updated;
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        signIn,
        signOut,
        updatePassword,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
