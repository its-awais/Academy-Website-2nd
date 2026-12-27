
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "@/lib/api";
import type {
  Enrollment,
  EnrollmentCreate,
  EnrollmentStatusUpdate,
  Page,
} from "@/types/api";

export const PAGE_SIZE = 10;

interface EnrollmentFilters {
  page: number;
  q: string;
  status?: "active" | "completed" | "cancelled";
}

// Fetches enrollments with search, status filters, and pagination.
export const useEnrollments = ({
  page,
  q,
  status,
}: EnrollmentFilters) =>
  useQuery({
    queryKey: ["enrollments", page, q, status],
    queryFn: () => {
      const params = new URLSearchParams({
        p: String(page),
        page_size: String(PAGE_SIZE),
      });

      if (q) params.set("q", q);
      if (status) params.set("status", status);

      return api<Page<Enrollment>>(`/enrollments?${params}`);
    },
    placeholderData: keepPreviousData,
  });

// Fetches one enrollment by its UUID.
export const useEnrollment = (id: string) =>
  useQuery({
    queryKey: ["enrollments", id],
    queryFn: () => api<Enrollment>(`/enrollments/${id}`),
    enabled: Boolean(id),
  });

// Handles enrollment mutations and refreshes enrollment queries.
function useEnrollmentMutation<T>(
  mutationFn: (data: T) => Promise<Enrollment>
) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: (enrollment) => {
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      qc.setQueryData(["enrollments", enrollment.id], enrollment);
    },
  });
}

// Creates a new student enrollment.
export const useCreateEnrollment = () =>
  useEnrollmentMutation((data: EnrollmentCreate) =>
    api<Enrollment>("/enrollments", {
      method: "POST",
      body: data,
    })
  );

// Updates an enrollment status.
export const useUpdateEnrollmentStatus = () =>
  useEnrollmentMutation(
    ({
      id,
      ...data
    }: EnrollmentStatusUpdate & { id: string }) =>
      api<Enrollment>(`/enrollments/${id}/status`, {
        method: "PATCH",
        body: data,
      })
  );
