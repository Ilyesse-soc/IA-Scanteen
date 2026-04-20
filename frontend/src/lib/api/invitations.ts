/**
 * lib/api/invitations.ts — Invitation management API calls
 *
 * Changements : createInvitationApi peut retourner UserCreatedNoSmtpResponse (SMTP désactivé).
 */

import { apiClient } from "./client";
import type {
  Invitation,
  InvitationListResponse,
  Role,
  User,
  UserCreatedNoSmtpResponse,
} from "@/types";

export async function createInvitationApi(
  email: string,
  role: Role
): Promise<Invitation | UserCreatedNoSmtpResponse> {
  const { data } = await apiClient.post<Invitation | UserCreatedNoSmtpResponse>("/invitations", {
    email,
    role,
  });
  return data;
}

export function isUserCreatedNoSmtpResponse(
  data: Invitation | UserCreatedNoSmtpResponse
): data is UserCreatedNoSmtpResponse {
  return "credentials" in data && data.credentials != null;
}

export async function listInvitationsApi(status?: string): Promise<InvitationListResponse> {
  const params = status ? { status } : {};
  const { data } = await apiClient.get<InvitationListResponse>("/invitations", { params });
  return data;
}

export async function deleteInvitationApi(ulid: string): Promise<void> {
  await apiClient.delete(`/invitations/${ulid}`);
}

export async function acceptInvitationApi(
  token: string,
  full_name: string,
  password: string
): Promise<User> {
  const { data } = await apiClient.post<User>("/invitations/accept", {
    token,
    full_name,
    password,
  });
  return data;
}
