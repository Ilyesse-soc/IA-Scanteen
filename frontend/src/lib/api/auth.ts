/**
 * lib/api/auth.ts - Authentication API calls
 */

import axios from "axios";
import { apiClient } from "./client";
import type { TokenResponse, User } from "@/types";

export async function loginApi(email: string, password: string): Promise<TokenResponse> {
  const { data } = await axios.post<TokenResponse>(
    "/api/auth/login",
    { email, password },
    { withCredentials: true }
  );
  return data;
}

export async function refreshApi(refreshToken: string): Promise<TokenResponse> {
  const { data } = await apiClient.post<TokenResponse>("/auth/refresh", {
    refresh_token: refreshToken,
  });
  return data;
}

export async function getMeApi(): Promise<User> {
  const { data } = await apiClient.get<User>("/auth/me");
  return data;
}
