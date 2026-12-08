import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Page, User } from "@/types/api";

export interface UserFilters { page: number; q: string }
const PAGE_SIZE = 10;

export const useUsers = ({ page, q }: UserFilters) =>
  useQuery({
    queryKey: ["users", page, q],
    queryFn: () => api<Page<User>>(`/users?page=${page}&page_size=${PAGE_SIZE}${q ? `&q=${encodeURIComponent(q)}` : ""}`),
    placeholderData: keepPreviousData,
  });

function useUserMutation<V>(fn: (v: V) => Promise<User>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }) });
}

export const useCreateSubadmin = () =>
  useUserMutation((v: { full_name: string; email: string; temporary_password: string }) => api<User>("/users", { method: "POST", body: v }));
export const useSetActive = () =>
  useUserMutation((v: { id: string; active: boolean }) => api<User>(`/users/${v.id}/${v.active ? "reactivate" : "deactivate"}`, { method: "POST" }));
export const useResetPassword = () =>
  useUserMutation((v: { id: string; temporary_password: string }) => api<User>(`/users/${v.id}/reset-password`, { method: "POST", body: { temporary_password: v.temporary_password } }));
export { PAGE_SIZE };
