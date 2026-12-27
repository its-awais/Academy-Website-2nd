
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Payment, EnrollmentPaymentSummary } from "@/types/api";

// Formats amounts as Pakistani Rupees.
function formatCurrency(value: string | number) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

// Formats the payment date in a readable format.
function formatPaymentDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

// Generates the payment receipt PDF and returns the document.
export function generatePaymentReceipt(
  payment: Payment,
  summary: EnrollmentPaymentSummary,
  academyName: string,
) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a5",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  const navy = [30, 41, 59] as const;
  const muted = [100, 116, 139] as const;
  const border = [226, 232, 240] as const;
  const indigo = [79, 70, 229] as const;

  // Header
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageWidth, 45, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(21);
  doc.text(academyName, 14, 19);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("OFFICIAL PAYMENT RECEIPT", 14, 29);

  doc.setFontSize(9);
  doc.text(
    `Receipt No: ${payment.receipt_number}`,
    pageWidth - 14,
    29,
    { align: "right" },
  );

  // Student information
  doc.setTextColor(...muted);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("STUDENT INFORMATION", 14, 60);

  doc.setDrawColor(...border);
  doc.line(14, 64, pageWidth - 14, 64);

  doc.setTextColor(...muted);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Student Name", 14, 74);
  doc.text("Payment Date", 110, 74);

  doc.setTextColor(...navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(payment.student_name, 14, 81);
  doc.text(formatPaymentDate(payment.payment_date), 110, 81);

  // Payment amount highlight
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(14, 94, pageWidth - 28, 29, 3, 3, "F");

  doc.setTextColor(...indigo);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("AMOUNT RECEIVED", 21, 105);

  doc.setFontSize(19);
  doc.text(formatCurrency(payment.amount), 21, 116);

  // Financial summary
  doc.setTextColor(...navy);
  doc.setFontSize(11);
  doc.text("PAYMENT SUMMARY", 14, 139);

  autoTable(doc, {
    startY: 145,
    theme: "grid",
    head: [["Description", "Amount"]],
    body: [
      ["Total Enrollment Fee", formatCurrency(summary.total_fee)],
      ["Total Paid to Date", formatCurrency(summary.amount_paid)],
      ["Current Remaining Balance", formatCurrency(summary.balance)],
    ],
    styles: {
      font: "helvetica",
      fontSize: 10,
      cellPadding: 5,
      textColor: [...navy],
      lineColor: [...border],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [...navy],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      1: {
        halign: "right",
        fontStyle: "bold",
      },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as jsPDF & { lastAutoTable: { finalY: number } })
      .lastAutoTable.finalY;

  // Payment details
  const detailsY = finalY + 15;

  doc.setTextColor(...navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("PAYMENT DETAILS", 14, detailsY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...muted);

  doc.text("Payment Method", 14, detailsY + 10);
  doc.text(
    payment.payment_method.replaceAll("_", " ").toUpperCase(),
    55,
    detailsY + 10,
  );

  if (payment.reference_number) {
    doc.text("Reference Number", 14, detailsY + 19);
    doc.setTextColor(...navy);
    doc.text(payment.reference_number, 55, detailsY + 19);
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 20;

  doc.setDrawColor(...border);
  doc.line(14, footerY - 8, pageWidth - 14, footerY - 8);

  doc.setTextColor(...muted);
  doc.setFontSize(8);
  doc.text("Thank you for your payment.", pageWidth / 2, footerY, {
    align: "center",
  });

  return doc;
}

// Generates and downloads the payment receipt PDF.
export function downloadPaymentReceipt(
  payment: Payment,
  summary: EnrollmentPaymentSummary,
  academyName: string,
) {
  const doc = generatePaymentReceipt(payment, summary, academyName);

  doc.save(`Receipt-${payment.receipt_number}.pdf`);
}

// Generates the receipt PDF and opens the browser print dialog.
export function printPaymentReceipt(
  payment: Payment,
  summary: EnrollmentPaymentSummary,
  academyName: string,
) {
  const doc = generatePaymentReceipt(payment, summary, academyName);

  doc.autoPrint();
  window.open(doc.output("bloburl"), "_blank");
}
