
import { useState } from "react";
import { Download } from "lucide-react";

import { api } from "@/lib/api";
import type {
  Payment,
  EnrollmentPaymentSummary,
} from "@/types/api";

import { downloadPaymentReceipt } from "./Receipt";

// Fetches receipt information and downloads the payment PDF.
export default function PaymentReceiptButton({
  payment,
}: {
  payment: Payment;
}) {
  const [isLoading, setIsLoading] = useState(false);

  // Fetches the latest payment summary and academy details.
  async function handleDownload() {
    try {
      setIsLoading(true);

      const [summary, academy] = await Promise.all([
        api<EnrollmentPaymentSummary>(
          `/payments/enrollments/${payment.enrollment_id}/summary`
        ),
        api<{ academy_name: string }>("/settings/academy"),
      ]);

      downloadPaymentReceipt(
        payment,
        summary,
        academy.academy_name
      );
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Unable to download receipt."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isLoading}
      className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Download size={15} />
      {isLoading ? "Preparing..." : "Download"}
    </button>
  );
}
