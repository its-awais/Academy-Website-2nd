
import { useState } from "react";
import {
  Banknote,
  CalendarDays,
  Receipt,
  Search,
  Wallet,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";

import { useAuth } from "@/features/auth/AuthContext";
import PaymentFormModal from "./PaymentsFormModal";
import PaymentEditModal from "./PaymentEditModal";
import PaymentDeleteModal from "./PaymentDeleteModal";
import { useDebounce } from "@/hooks/useDebounce";
import { ApiError } from "@/lib/api";
import { PAGE_SIZE, usePayments } from "./api";
import PaymentReceiptButton from "./PaymentReceiptButton";
import type {
  Payment,
  PaymentMethod,
} from "@/types/api";

// Formats a monetary amount in Pakistani Rupees.
function formatFee(value: string | number) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

// Formats a date for display.
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

// Converts API errors into readable messages.
function getError(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

// Returns a readable payment method label.
function getMethodLabel(method: PaymentMethod) {
  const labels: Record<PaymentMethod, string> = {
    cash: "Cash",
    bank_transfer: "Bank Transfer",
    online_payment: "Online Payment",
  };

  return labels[method];
}

// Returns styling for each payment method.
function getMethodStyle(method: PaymentMethod) {
  const styles: Record<PaymentMethod, string> = {
    cash: "bg-emerald-50 text-emerald-700",
    bank_transfer: "bg-blue-50 text-blue-700",
    online_payment: "bg-violet-50 text-violet-700",
  };

  return styles[method];
}

// Displays one payment row with Admin-only correction actions.

  
// Displays one payment row with receipt download and Admin-only correction actions.
function PaymentRow({
  payment,
  canCorrect,
  onEdit,
  onDelete,
}: {
  payment: Payment;
  canCorrect: boolean;
  onEdit: (payment: Payment) => void;
  onDelete: (payment: Payment) => void;
}) {
  return (
    <tr className="border-b border-slate-100 transition-colors hover:bg-slate-50/70">
      <td className="px-5 py-4">
        <div className="font-semibold text-slate-900">
          {payment.receipt_number}
        </div>
        <div className="mt-1 text-xs text-slate-500">
          {payment.reference_number || "No reference"}
        </div>
      </td>

      <td className="px-5 py-4">
        <div className="font-semibold text-slate-900">
          {payment.student_name}
        </div>
        <div className="mt-1 text-xs text-slate-500">
          Student
        </div>
      </td>

      <td className="px-5 py-4 font-semibold text-slate-900">
        {formatFee(payment.amount)}
      </td>

      <td className="px-5 py-4">
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getMethodStyle(payment.payment_method)}`}
        >
          {getMethodLabel(payment.payment_method)}
        </span>
      </td>

      <td className="px-5 py-4 text-sm text-slate-600">
        {formatDate(payment.payment_date)}
      </td>

      <td className="px-5 py-4">
        <div className="flex items-center gap-2">
          <PaymentReceiptButton payment={payment} />

          {canCorrect && (
            <>
              <button
                type="button"
                onClick={() => onEdit(payment)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
              >
                <Pencil size={15} />
                Edit
              </button>

              <button
                type="button"
                onClick={() => onDelete(payment)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                <Trash2 size={15} />
                Delete
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}


export default function PaymentsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const [selectedPayment, setSelectedPayment] =
    useState<Payment | null>(null);

  const [paymentToDelete, setPaymentToDelete] =
    useState<Payment | null>(null);

  const { can } = useAuth();
  const canCorrect = can("payments:correct");

  const debouncedSearch = useDebounce(search, 400);

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = usePayments({
    page,
    q: debouncedSearch,
    payment_method: method || undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
  });

  const payments = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const visibleTotal = payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0
  );

  // Resets pagination when search or filters change.
  function resetPage() {
    setPage(1);
  }

  // Clears all payment filters.
  function clearFilters() {
    setSearch("");
    setMethod("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  // Opens the correction modal for the selected payment.
  function openEditModal(payment: Payment) {
    setSelectedPayment(payment);
  }

  // Opens the deletion confirmation for the selected payment.
  function openDeleteModal(payment: Payment) {
    setPaymentToDelete(payment);
  }

  const hasFilters = Boolean(
    search || method || dateFrom || dateTo
  );

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
            <Receipt size={22} />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Payments
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage payment records and receipts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={isFetching ? "animate-spin" : ""}
            />
            Refresh
          </button>

          {can("payments:create") && (
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plus size={17} />
              Record payment
            </button>
          )}
        </div>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Payments found
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {total}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Receipt size={21} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Current page collection
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatFee(visibleTotal)}
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet size={21} />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">
            Payment records
          </h2>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              <X size={15} />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative sm:col-span-2 xl:col-span-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPage();
              }}
              placeholder="Search receipt or student..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <select
            value={method}
            onChange={(event) => {
              setMethod(event.target.value as PaymentMethod | "");
              resetPage();
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">All payment methods</option>
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="online_payment">Online payment</option>
          </select>

          <div className="relative">
            <CalendarDays
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                resetPage();
              }}
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              aria-label="Start date"
            />
          </div>

          <div className="relative">
            <CalendarDays
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value);
                resetPage();
              }}
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              aria-label="End date"
            />
          </div>
        </div>
      </section>

      {/* Payment table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="flex items-center gap-3 text-sm text-slate-500">
              <RefreshCw size={18} className="animate-spin" />
              Loading payments...
            </div>
          </div>
        ) : isError ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-4 text-center">
            <p className="font-medium text-red-600">
              {getError(error)}
            </p>

            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        ) : payments.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Banknote size={23} />
            </div>

            <h3 className="font-semibold text-slate-900">
              No payments found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {hasFilters
                ? "Try changing your search or filters."
                : "Payment records will appear here once payments are recorded."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-4">Receipt</th>
                    <th className="px-5 py-4">Student</th>
                    <th className="px-5 py-4">Amount</th>
                    <th className="px-5 py-4">Method</th>
                    <th className="px-5 py-4">Payment date</th>
                    <th className="px-5 py-4">Actions</th>
                    
                  </tr>
                </thead>

                <tbody>
                  {payments.map((payment) => (
                    <PaymentRow
                      key={payment.id}
                      payment={payment}
                      canCorrect={canCorrect}
                      onEdit={openEditModal}
                      onDelete={openDeleteModal}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-800">
                  {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-slate-800">
                  {Math.min(page * PAGE_SIZE, total)}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-800">
                  {total}
                </span>{" "}
                payments
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <span className="px-2 text-sm font-medium text-slate-600">
                  {page} / {Math.max(totalPages, 1)}
                </span>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Record payment modal */}
      {showPaymentModal && (
        <PaymentFormModal
          onClose={() => setShowPaymentModal(false)}
        />
      )}

      {/* Edit payment modal */}
      {selectedPayment && (
        <PaymentEditModal
          key={selectedPayment.id}
          payment={selectedPayment}
          onClose={() => setSelectedPayment(null)}
        />
      )}

      {/* Delete payment confirmation modal */}
      {paymentToDelete && (
        <PaymentDeleteModal
          key={paymentToDelete.id}
          payment={paymentToDelete}
          onClose={() => setPaymentToDelete(null)}
        />
      )}
    </div>
  );
}
