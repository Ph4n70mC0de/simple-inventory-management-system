import type { UserRole } from "../../components/layout/navigation";
import type { UserProfile } from "../auth/types";

export interface UserListResponse {
  items: UserProfile[];
  total: number;
}

export interface UserCreatePayload {
  full_name: string;
  email: string;
  role: UserRole;
  temporary_password: string;
}

export interface UserUpdatePayload {
  full_name?: string;
  role?: UserRole;
  is_active?: boolean;
  temporary_password?: string;
}
