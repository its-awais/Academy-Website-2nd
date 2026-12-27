import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, setAuthExpiredHandler } from "@/lib/api";
import type { Me, User } from "@/types/api";

interface AuthValue {
  user: User | null;
  permissions: string[];
  isLoading: boolean;
  can: (permission: string) => boolean;
  login: (email: string, password: string,  portal: "admin" | "staff") => Promise<Me>;
  logout: () => Promise<void>;
  changePassword: (current: string, next: string) => Promise<Me>;
}
const AuthContext = createContext<AuthValue | null>(null);
const ME_KEY = ["me"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try { return await api<Me>("/auth/me"); }
      catch (e) { if (e instanceof ApiError && e.status === 401) return null; throw e; }
    },
    staleTime: 60_000,
  });

  useEffect(() => { setAuthExpiredHandler(() => { qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" }); qc.setQueryData(ME_KEY, null); }); }, [qc]);

  const loginM = useMutation({
  mutationFn: (v: {
    email: string;
    password: string;
    portal: "admin" | "staff";
  }) =>
    api<Me>("/auth/login", {
      method: "POST",
      body: v,
    }),

  onSuccess: (data) => {
    qc.clear();
    qc.setQueryData(ME_KEY, data);
  },
});
  const changeM = useMutation({
    mutationFn: (v: { current_password: string; new_password: string }) => api<Me>("/auth/change-password", { method: "POST", body: v }),
    onSuccess: (data) => qc.setQueryData(ME_KEY, data),
  });

  
  // Clears local authentication state and attempts server logout.
  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      qc.setQueryData(ME_KEY, null);

      qc.removeQueries({
        predicate: (query) => query.queryKey[0] !== "me",
      });
    }
  }, [qc]);


  const value = useMemo<AuthValue>(() => {
    const permissions = me.data?.permissions ?? [];
    return {
      user: me.data?.user ?? null, permissions, isLoading: me.isLoading,
      can: (p) => permissions.includes(p),
      login: (email, password, portal) =>
      loginM.mutateAsync({ email, password, portal }),
      logout,
      changePassword: (current_password, new_password) => changeM.mutateAsync({ current_password, new_password }),
    };
  }, [me.data, me.isLoading, loginM, changeM, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
