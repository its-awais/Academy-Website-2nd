
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "@/lib/api";
import type {
  EnrollmentPaymentSummary,
  Page,
  Payment,
  PaymentCreate,
  PaymentMethod,
  PaymentUpdate,
} from "@/types/api";

export const PAGE_SIZE = 10;

interface PaymentFilters {
  page: number;
  q: string;
  payment_method?: PaymentMethod;
  date_from?: string;
  date_to?: string;
}

interface DeletePaymentVariables {
  paymentId: string;
  enrollmentId: string;
}

// Builds URL parameters for payment listing filters.
function buildPaymentParams(filters: PaymentFilters) {
  const params = new URLSearchParams({
    p: String(filters.page),
    page_size: String(PAGE_SIZE),
  });

  if (filters.q) params.set("q", filters.q);
  if (filters.payment_method) {
    params.set("payment_method", filters.payment_method);
  }
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);

  return params;
}

// Fetches payments with search, filters, and pagination.
export const usePayments = (filters: PaymentFilters) =>
  useQuery({
    queryKey: [
      "payments",
      filters.page,
      filters.q,
      filters.payment_method,
      filters.date_from,
      filters.date_to,
    ],
    queryFn: () =>
      api<Page<Payment>>(`/payments?${buildPaymentParams(filters)}`),
    placeholderData: keepPreviousData,
  });

// Fetches one payment by its UUID.
export const usePayment = (id: string) =>
  useQuery({
    queryKey: ["payments", "detail", id],
    queryFn: () => api<Payment>(`/payments/${id}`),
    enabled: Boolean(id),
  });

// Fetches all payments recorded against an enrollment.
export const usePaymentHistory = (enrollmentId: string) =>
  useQuery({
    queryKey: ["payments", "history", enrollmentId],
    queryFn: () =>
      api<Payment[]>(`/payments/enrollments/${enrollmentId}/history`),
    enabled: Boolean(enrollmentId),
  });

// Fetches the financial summary of an enrollment.
export const usePaymentSummary = (enrollmentId: string) =>
  useQuery({
    queryKey: ["payments", "summary", enrollmentId],
    queryFn: () =>
      api<EnrollmentPaymentSummary>(
        `/payments/enrollments/${enrollmentId}/summary`
      ),
    enabled: Boolean(enrollmentId),
  });

// Records a payment and refreshes affected payment data.
export const useCreatePayment = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (data: PaymentCreate) =>
      api<Payment>("/payments", {
        method: "POST",
        body: data,
      }),

    onSuccess: (payment) => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({
        queryKey: ["payments", "history", payment.enrollment_id],
      });
      qc.invalidateQueries({
        queryKey: ["payments", "summary", payment.enrollment_id],
      });
    },
  });
};

// Updates a payment and refreshes its list, history, and summary.
export const useUpdatePayment = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({
      paymentId,
      data,
    }: {
      paymentId: string;
      data: PaymentUpdate;
    }) =>
      api<Payment>(`/payments/${paymentId}`, {
        method: "PATCH",
        body: data,
      }),

    onSuccess: (payment) => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({
        queryKey: ["payments", "detail", payment.id],
      });
      qc.invalidateQueries({
        queryKey: ["payments", "history", payment.enrollment_id],
      });
      qc.invalidateQueries({
        queryKey: ["payments", "summary", payment.enrollment_id],
      });
    },
  });
};

// Deletes a payment and refreshes affected payment data.
export const useDeletePayment = () => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ paymentId }: DeletePaymentVariables) =>
      api<void>(`/payments/${paymentId}`, {
        method: "DELETE",
      }),

    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({
        queryKey: ["payments", "detail", variables.paymentId],
      });
      qc.invalidateQueries({
        queryKey: ["payments", "history", variables.enrollmentId],
      });
      qc.invalidateQueries({
        queryKey: ["payments", "summary", variables.enrollmentId],
      });
    },
  });
};
