import { apiFetch } from "../../lib/api-client";
import type { UserProfile } from "../auth/types";
import type { UserCreatePayload, UserListResponse, UserUpdatePayload } from "./types";

export function listUsers(): Promise<UserListResponse> {
  return apiFetch<UserListResponse>("/users", { method: "GET" });
}

export function createUser(payload: UserCreatePayload): Promise<UserProfile> {
  return apiFetch<UserProfile>("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateUser(userId: string, payload: UserUpdatePayload): Promise<UserProfile> {
  return apiFetch<UserProfile>(`/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
