
import { useState, type FormEvent } from "react";
import { AlertCircle, LoaderCircle, X } from "lucide-react";

import { ApiError } from "@/lib/api";
import { useUpdatePayment } from "@/features/payments/api";
import type { Payment, PaymentMethod, PaymentUpdate } from "@/types/api";

interface PaymentEditModalProps {
  payment: Payment;
  onClose: () => void;
}

// Formats an API error into a readable message.
function getError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

// Returns a readable payment method label.
function getMethodLabel(method: PaymentMethod): string {
  const labels: Record<PaymentMethod, string> = {
    cash: "Cash",
    bank_transfer: "Bank transfer",
    online_payment: "Online payment",
  };

  return labels[method];
}

// Allows an Admin to correct an existing payment.
export default function PaymentEditModal({
  payment,
  onClose,
}: PaymentEditModalProps) {
  const [amount, setAmount] = useState(payment.amount);
  const [method, setMethod] = useState<PaymentMethod>(
    payment.payment_method
  );
  const [referenceNumber, setReferenceNumber] = useState(
    payment.reference_number ?? ""
  );
  const [paymentDate, setPaymentDate] = useState(payment.payment_date);

  const updatePayment = useUpdatePayment();

  const amountValue = Number(amount);
  const amountInvalid =
    amount.trim() === "" ||
    !Number.isFinite(amountValue) ||
    amountValue <= 0;

  // Validates and submits the payment correction.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (amountInvalid || !paymentDate) return;

    const payload: PaymentUpdate = {
      amount: amount.trim(),
      payment_method: method,
      reference_number: referenceNumber.trim() || null,
      payment_date: paymentDate,
    };

    updatePayment.mutate(
      {
        paymentId: payment.id,
        data: payload,
      },
      {
        onSuccess: onClose,
      }
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Correct payment
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Update the details of an existing payment.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={updatePayment.isPending}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X size={21} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="max-h-[70vh] space-y-5 overflow-y-auto p-6">

            {/* Receipt information */}
            <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                Receipt number
              </p>
              <p className="mt-1 font-bold text-slate-900">
                {payment.receipt_number}
              </p>

              <div className="mt-3 border-t border-indigo-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  Enrollment ID
                </p>
                <p className="mt-1 break-all text-sm font-medium text-slate-700">
                  {payment.enrollment_id}
                </p>
              </div>
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <label
                htmlFor="edit-payment-amount"
                className="block text-sm font-semibold text-slate-700"
              >
                Payment amount (PKR)
              </label>

              <input
                id="edit-payment-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />

              {amountInvalid && amount.trim() !== "" && (
                <p className="text-xs font-medium text-red-600">
                  Enter an amount greater than zero.
                </p>
              )}
            </div>

            {/* Payment method */}
            <div className="space-y-2">
              <label
                htmlFor="edit-payment-method"
                className="block text-sm font-semibold text-slate-700"
              >
                Payment method
              </label>

              <select
                id="edit-payment-method"
                value={method}
                onChange={(event) =>
                  setMethod(event.target.value as PaymentMethod)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              >
                {(
                  [
                    "cash",
                    "bank_transfer",
                    "online_payment",
                  ] as PaymentMethod[]
                ).map((value) => (
                  <option key={value} value={value}>
                    {getMethodLabel(value)}
                  </option>
                ))}
              </select>
            </div>

            {/* Reference number */}
            <div className="space-y-2">
              <label
                htmlFor="edit-payment-reference"
                className="block text-sm font-semibold text-slate-700"
              >
                Reference number
                <span className="ml-1 font-normal text-slate-400">
                  (Optional)
                </span>
              </label>

              <input
                id="edit-payment-reference"
                type="text"
                maxLength={100}
                value={referenceNumber}
                onChange={(event) =>
                  setReferenceNumber(event.target.value)
                }
                placeholder="Enter transaction reference"
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            {/* Payment date */}
            <div className="space-y-2">
              <label
                htmlFor="edit-payment-date"
                className="block text-sm font-semibold text-slate-700"
              >
                Payment date
              </label>

              <input
                id="edit-payment-date"
                type="date"
                value={paymentDate}
                onChange={(event) =>
                  setPaymentDate(event.target.value)
                }
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </div>

            {/* Information */}
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-sm leading-6 text-amber-800">
                The server validates the corrected amount against
                the enrollment balance. The receipt number and
                enrollment cannot be changed.
              </p>
            </div>

            {/* Error */}
            {updatePayment.isError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <p>{getError(updatePayment.error)}</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={updatePayment.isPending}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                updatePayment.isPending ||
                amountInvalid ||
                !paymentDate
              }
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {updatePayment.isPending && (
                <LoaderCircle size={17} className="animate-spin" />
              )}
              {updatePayment.isPending
                ? "Saving..."
                : "Save correction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
