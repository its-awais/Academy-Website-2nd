import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import type { Account, AuthConfig, Challenge, Provider, SocialPending } from "./types";

export const ACCOUNT_KEY = ["public", "me"];
const post = <T,>(path: string, body?: unknown) => api<T>(path, { method: "POST", body });

export const errorMessage = (e: unknown) =>
  e instanceof ApiError ? e.message : "Could not reach the server. Check your connection and try again.";

export const useAccount = () =>
  useQuery({
    queryKey: ACCOUNT_KEY,
    queryFn: async () => {
      // Anonymous visitors have no CSRF cookie, so browsing the site makes no account request.
      if (!document.cookie.includes("public_csrf_token=")) return null;
      try { return await api<Account>("/account/me"); }
      catch (e) { if (e instanceof ApiError && e.status === 401) return null; throw e; }
    },
    staleTime: 60_000,
  });

export const useAuthConfig = () =>
  useQuery({ queryKey: ["public", "auth-config"], queryFn: () => api<AuthConfig>("/public-auth/config") });

export function useSetAccount() {
  const qc = useQueryClient();
  return (account: Account | null) => qc.setQueryData(ACCOUNT_KEY, account);
}

export function useLogin() {
  const setAccount = useSetAccount();
  return useMutation({
    mutationFn: (v: { email: string; password: string; turnstile_token: string }) => post<Account>("/public-auth/login", v),
    onSuccess: setAccount,
  });
}
export const useSignup = () =>
  useMutation({ mutationFn: (v: { full_name: string; email: string; password: string; turnstile_token: string }) => post<Challenge>("/public-auth/signup", v) });
export const useVerifyEmail = () =>
  useMutation({ mutationFn: (v: { challenge_id: string; code: string }) => post<Account>("/public-auth/verify-email", v) });
export const useResendCode = () =>
  useMutation({ mutationFn: (challenge_id: string) => post<Challenge>("/public-auth/resend-code", { challenge_id }) });
export const useForgotPassword = () =>
  useMutation({ mutationFn: (v: { email: string; turnstile_token: string }) => post<Challenge>("/public-auth/forgot-password", v) });
export const useResetPassword = () =>
  useMutation({ mutationFn: (v: { challenge_id: string; code: string; password: string }) => post("/public-auth/reset-password", v) });

export const useSocialPending = (enabled: boolean) =>
  useQuery({ queryKey: ["public", "social-pending"], queryFn: () => api<SocialPending>("/public-auth/social/pending"), enabled, retry: false });
export const useSocialEmail = () =>
  useMutation({ mutationFn: (email: string) => post<Challenge>("/public-auth/social/email", { email }) });

/** Sends the browser to the provider. `link` connects a provider to the signed-in account. */
export function useSocialRedirect(link = false) {
  return useMutation({
    mutationFn: async ({ provider, next }: { provider: Provider; next?: string }) => {
      if (link) await api("/account/me"); // renews an expired session first
      return post<{ authorization_url: string }>(`/public-auth/social/${provider}/${link ? "link" : "start"}`, link ? undefined : { next });
    },
    onSuccess: (data) => window.location.assign(data.authorization_url),
  });
}

export function useLogout() {
  const setAccount = useSetAccount();
  return useMutation({ mutationFn: () => post("/public-auth/logout"), onSuccess: () => setAccount(null) });
}
export function useUpdateProfile() {
  const setAccount = useSetAccount();
  return useMutation({
    mutationFn: (full_name: string) => api<Account>("/account/profile", { method: "PATCH", body: { full_name } }),
    onSuccess: setAccount,
  });
}
export const useMyEnrollments = () =>
  useQuery({ queryKey: ["public", "enrollments"], queryFn: () => api<unknown[]>("/account/enrollments") });
