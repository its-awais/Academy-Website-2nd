
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  X,
} from "lucide-react";

import { ApiError } from "@/lib/api";
import { useEnrollments } from "@/features/enrollments/api";
import {
  useCreatePayment,
  usePaymentSummary,
} from "./api";

import type {
  PaymentCreate,
  PaymentMethod,
} from "@/types/api";

interface PaymentFormModalProps {
  onClose: () => void;
}

// Formats an amount as Pakistani Rupees.
function formatFee(value: string | number) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

// Converts API errors into readable messages.
function getError(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

// Displays the form for recording a new payment.
export default function PaymentFormModal({
  onClose,
}: PaymentFormModalProps) {
  const [enrollmentSearch, setEnrollmentSearch] = useState("");
  const [enrollmentId, setEnrollmentId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [paymentDate, setPaymentDate] = useState("");

  const enrollmentsQuery = useEnrollments({
    page: 1,
    q: enrollmentSearch,
    status: "active",
  });

  const enrollments = enrollmentsQuery.data?.items ?? [];

  const summaryQuery = usePaymentSummary(enrollmentId);
  const summary = summaryQuery.data;

  const createPayment = useCreatePayment();

  const amountValue = Number(amount);
  const balance = Number(summary?.balance ?? 0);

  const amountInvalid =
    amount.trim() !== "" &&
    (!Number.isFinite(amountValue) ||
      amountValue <= 0 ||
      amountValue > balance);

  // Submits the payment after validating the selected enrollment and amount.
  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !enrollmentId ||
      !summary ||
      summary.balance === "0" ||
      amountInvalid ||
      !amount.trim()
    ) {
      return;
    }

    const payload: PaymentCreate = {
      enrollment_id: enrollmentId,
      amount: amount.trim(),
      payment_method: method,
      reference_number: referenceNumber.trim() || null,
      ...(paymentDate ? { payment_date: paymentDate } : {}),
    };

    createPayment.mutate(payload);
  }

  const payment = createPayment.data;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        className="my-auto w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2
              id="payment-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Record payment
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Record a payment against an active enrollment.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={createPayment.isPending}
            aria-label="Close payment form"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed"
          >
            <X size={20} />
          </button>
        </div>

        {payment ? (
          <div className="space-y-5 p-6">
            <div className="flex flex-col items-center rounded-xl bg-emerald-50 px-5 py-7 text-center">
              <CheckCircle2
                size={42}
                className="text-emerald-600"
              />
              <h3 className="mt-3 text-lg font-bold text-emerald-800">
                Payment recorded successfully
              </h3>
              <p className="mt-1 text-sm text-emerald-700">
                Your payment receipt has been generated.
              </p>
              <div className="mt-5 w-full rounded-lg border border-emerald-200 bg-white p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Receipt number
                </p>
                <p className="mt-2 break-all text-lg font-bold text-slate-900">
                  {payment.receipt_number}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {formatFee(payment.amount)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 p-6">
            {/* Enrollment selection */}
            <div>
              <label
                htmlFor="enrollment-search"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Find active enrollment
              </label>

              <input
                id="enrollment-search"
                type="search"
                value={enrollmentSearch}
                onChange={(event) => {
                  setEnrollmentSearch(event.target.value);
                  setEnrollmentId("");
                }}
                placeholder="Search by student name..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />

              <select
                value={enrollmentId}
                onChange={(event) => {
                  setEnrollmentId(event.target.value);
                  setAmount("");
                }}
                required
                className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">Select an enrollment</option>
                {enrollments.map((enrollment) => (
                  <option
                    key={enrollment.id}
                    value={enrollment.id}
                  >
                    {enrollment.student_name} — {enrollment.course_name}
                  </option>
                ))}
              </select>

              {enrollmentsQuery.isFetching && (
                <p className="mt-2 text-xs text-slate-500">
                  Searching enrollments...
                </p>
              )}

              {!enrollmentsQuery.isFetching &&
                enrollments.length === 0 && (
                  <p className="mt-2 text-xs text-amber-600">
                    No active enrollments found.
                  </p>
                )}
            </div>

            {/* Financial summary */}
            {enrollmentId && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-800">
                  Enrollment financial summary
                </h3>

                {summaryQuery.isLoading ? (
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                    />
                    Loading balance...
                  </div>
                ) : summaryQuery.isError ? (
                  <p className="text-sm text-red-600">
                    {getError(summaryQuery.error)}
                  </p>
                ) : summary ? (
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        Total fee
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {formatFee(summary.total_fee)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">
                        Paid
                      </p>
                      <p className="mt-1 text-sm font-bold text-emerald-700">
                        {formatFee(summary.amount_paid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">
                        Balance
                      </p>
                      <p className="mt-1 text-sm font-bold text-indigo-700">
                        {formatFee(summary.balance)}
                      </p>
                    </div>
                  </div>
                ) : null}

                {summary?.payment_status === "paid" && (
                  <p className="mt-3 text-sm font-medium text-emerald-700">
                    This enrollment is already fully paid.
                  </p>
                )}
              </div>
            )}

            {/* Payment amount */}
            <div>
              <label
                htmlFor="payment-amount"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Payment amount (PKR)
              </label>
              <input
                id="payment-amount"
                type="number"
                min="0.01"
                max={summary?.balance ?? undefined}
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
                disabled={!summary || balance <= 0}
                placeholder="Enter amount"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-100"
              />

              {amountInvalid && (
                <p className="mt-2 text-xs text-red-600">
                  Enter an amount greater than zero and no greater than the outstanding balance.
                </p>
              )}
            </div>

            {/* Payment method */}
            <div>
              <label
                htmlFor="payment-method"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Payment method
              </label>
              <select
                id="payment-method"
                value={method}
                onChange={(event) =>
                  setMethod(event.target.value as PaymentMethod)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="online_payment">Online payment</option>
              </select>
            </div>

            {/* Reference number */}
            <div>
              <label
                htmlFor="payment-reference"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Reference number (optional)
              </label>
              <input
                id="payment-reference"
                type="text"
                maxLength={100}
                value={referenceNumber}
                onChange={(event) =>
                  setReferenceNumber(event.target.value)
                }
                placeholder="Transaction or bank reference"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            {/* Payment date */}
            <div>
              <label
                htmlFor="payment-date"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Payment date (optional)
              </label>
              <input
                id="payment-date"
                type="date"
                value={paymentDate}
                onChange={(event) =>
                  setPaymentDate(event.target.value)
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            {createPayment.isError && (
              <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle
                  size={17}
                  className="mt-0.5 shrink-0"
                />
                {getError(createPayment.error)}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={createPayment.isPending}
                className="cursor-pointer rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  createPayment.isPending ||
                  !summary ||
                  summaryQuery.isError ||
                  summaryQuery.isLoading ||
                  balance <= 0 ||
                  !amount.trim() ||
                  amountInvalid
                }
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {createPayment.isPending && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                {createPayment.isPending
                  ? "Recording..."
                  : "Record payment"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
