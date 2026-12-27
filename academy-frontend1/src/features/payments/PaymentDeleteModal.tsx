
import { useDeletePayment } from "./api";
import type { Payment } from "@/types/api";

// Displays a confirmation dialog before permanently deleting a payment.
export default function PaymentDeleteModal({
  payment,
  onClose,
}: {
  payment: Payment;
  onClose: () => void;
}) {
  const deletePayment = useDeletePayment();

  // Converts mutation errors into readable messages.
  function getErrorMessage() {
    if (deletePayment.error instanceof Error) {
      return deletePayment.error.message;
    }

    return "Unable to delete this payment. Please try again.";
  }

  // Deletes the payment and closes the dialog after success.
  function handleDelete() {
    deletePayment.mutate(
      {
        paymentId: payment.id,
        enrollmentId: payment.enrollment_id,
      },
      {
        onSuccess: onClose,
      }
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-lg font-bold text-slate-900">
            Delete payment
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Confirm whether you want to permanently delete this record.
          </p>
        </div>

        <div className="space-y-4 p-6">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-800">
              This action cannot be undone.
            </p>
            <p className="mt-1 text-sm text-red-700">
              Deleting this payment will update the enrollment's payment
              balance.
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 p-4 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Receipt</span>
              <span className="font-semibold text-slate-900">
                {payment.receipt_number}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Amount</span>
              <span className="font-semibold text-slate-900">
                {new Intl.NumberFormat("en-PK", {
                  style: "currency",
                  currency: "PKR",
                  maximumFractionDigits: 2,
                }).format(Number(payment.amount))}
              </span>
            </div>
          </div>

          {deletePayment.isError && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {getErrorMessage()}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={deletePayment.isPending}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={deletePayment.isPending}
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deletePayment.isPending ? "Deleting..." : "Delete payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
