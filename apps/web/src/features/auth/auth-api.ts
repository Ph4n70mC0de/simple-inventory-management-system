import { apiFetch } from "../../lib/api-client";
import type { ChangePasswordPayload, LoginCredentials, UserProfile } from "./types";

export function fetchCurrentUser(): Promise<UserProfile> {
  return apiFetch<UserProfile>("/auth/me", { method: "GET" });
}

export function loginWithCredentials(credentials: LoginCredentials): Promise<UserProfile> {
  return apiFetch<UserProfile>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export function logoutSession(): Promise<void> {
  return apiFetch<void>("/auth/logout", {
    method: "POST",
  });
}

export function changePassword(payload: ChangePasswordPayload): Promise<UserProfile> {
  return apiFetch<UserProfile>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
