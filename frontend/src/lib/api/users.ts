/**
 * lib/api/users.ts — User management API calls
 */

import { apiClient } from "./client";
import type { Role, User, UserListResponse, UserStatus } from "@/types";

interface ListUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: Role;
  status?: UserStatus;
}

export async function listUsersApi(params: ListUsersParams = {}): Promise<UserListResponse> {
  const { data } = await apiClient.get<UserListResponse>("/users", { params });
  return data;
}

export async function getUserApi(ulid: string): Promise<User> {
  const { data } = await apiClient.get<User>(`/users/${ulid}`);
  return data;
}

export async function updateUserRoleApi(ulid: string, role: Role): Promise<User> {
  const { data } = await apiClient.patch<User>(`/users/${ulid}/role`, { role });
  return data;
}

export async function updateUserStatusApi(ulid: string, status: "active" | "suspended"): Promise<User> {
  const { data } = await apiClient.patch<User>(`/users/${ulid}/status`, { status });
  return data;
}

export async function deleteUserApi(ulid: string): Promise<void> {
  await apiClient.delete(`/users/${ulid}`);
}

export interface ChangeOwnPasswordBody {
  new_password: string;
  confirm_password: string;
}

export async function changeOwnPasswordApi(body: ChangeOwnPasswordBody): Promise<User> {
  const { data } = await apiClient.patch<User>("/users/me/password", body);
  return data;
}
