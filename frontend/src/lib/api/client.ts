/**
 * lib/api/client.ts — Axios instance with JWT interceptors + silent refresh
 */

import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/lib/auth/store";
import type { ApiErrorResponse } from "@/types";

const API_BASE_URL = "/api/proxy";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  for (const p of failedQueue) {
    if (error) {
      p.reject(error);
    } else {
      p.resolve(token!);
    }
  }
  failedQueue = [];
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config;
    if (!originalRequest) return Promise.reject(error);

    const status = error.response?.status;
    const errorCode = error.response?.data?.error?.code;

    if (status === 401 && errorCode !== "INVALID_CREDENTIALS") {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${token}`;
          }
          return apiClient(originalRequest);
        });
      }

      isRefreshing = true;

      try {
        const res = await axios.post("/api/auth/refresh", {}, { withCredentials: true });
        const { access_token, user } = res.data;

        useAuthStore.getState().setAuth(user, access_token);
        processQueue(null, access_token);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        try {
          await fetch("/api/auth/clear-cookies", { method: "POST", credentials: "include" });
        } catch {
          /* ignore */
        }
        void useAuthStore.getState().logout();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function extractApiError(error: unknown): { code: string; message: string } {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined;
    if (data?.error) {
      return data.error;
    }
    return {
      code: "NETWORK_ERROR",
      message: error.message || "Une erreur réseau est survenue.",
    };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: "Une erreur inattendue est survenue.",
  };
}
