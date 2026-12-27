
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "@/lib/api";
import type {
  Page,
  Student,
  StudentCreate,
  StudentUpdate,
} from "@/types/api";

export const PAGE_SIZE = 10;

interface StudentFilters {
  page: number;
  q: string;
  is_active?: boolean;
}

export const useStudents = ({
  page,
  q,
  is_active,
}: StudentFilters) =>
  useQuery({
    queryKey: ["students", page, q, is_active],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(PAGE_SIZE),
      });

      if (q) params.set("q", q);

      if (is_active !== undefined) {
        params.set("is_active", String(is_active));
      }

      return api<Page<Student>>(`/students?${params}`);
    },
    placeholderData: keepPreviousData,
  });

export const useStudent = (id: string) =>
  useQuery({
    queryKey: ["students", id],
    queryFn: () => api<Student>(`/students/${id}`),
    enabled: Boolean(id),
  });

function useStudentMutation<T>(
  mutationFn: (data: T) => Promise<Student>
) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (student) => {
      qc.invalidateQueries({ queryKey: ["students"] });
      qc.setQueryData(["students", student.id], student);
    },
  });
}

export const useCreateStudent = () =>
  useStudentMutation((data: StudentCreate) =>
    api<Student>("/students", {
      method: "POST",
      body: data,
    })
  );

export const useUpdateStudent = () =>
  useStudentMutation(
    ({ id, ...data }: StudentUpdate & { id: string }) =>
      api<Student>(`/students/${id}`, {
        method: "PATCH",
        body: data,
      })
  );

export const useSetStudentActive = () =>
  useStudentMutation(
    ({ id, active }: { id: string; active: boolean }) =>
      api<Student>(
        `/students/${id}/${active ? "reactivate" : "deactivate"}`,
        { method: "POST" }
      )
  );
