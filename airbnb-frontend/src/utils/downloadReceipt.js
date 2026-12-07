import { fetchBookingDetails } from "./fetchBookingDetails.js";

const API_BASE_URL = "http://localhost:8084";

const formatAmountInr = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "-";
  return `INR ${numeric.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDateShort = (dateStr) => {
  if (!dateStr) return "-";
  const [year, month, day] = String(dateStr).split("-").map(Number);
  if (!year || !month || !day) return String(dateStr);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const formatDateTimeShort = (dateTimeStr) => {
  if (!dateTimeStr) return "-";
  const parsed = new Date(dateTimeStr);
  if (Number.isNaN(parsed.getTime())) return String(dateTimeStr);
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const sanitizePdfText = (value) => {
  if (value === null || value === undefined || value === "") return "-";
  return String(value)
    .replaceAll("₹", "INR ")
    .replaceAll("—", "-")
    .replaceAll("–", "-")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim() || "-";
};

const escapePdfLiteral = (text) =>
  text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

const wrapText = (text, maxChars = 54) => {
  const clean = sanitizePdfText(text);
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

/**
 * Generates a spec-compliant A4 PDF 1.4 receipt directly from verified booking data
 * when the running backend process does not yet expose /my-bookings/{id}/receipt.
 */
export function buildBookingReceiptPdfBlob(booking) {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 42;
  const contentWidth = pageWidth - marginX * 2;
  const labelColWidth = 175;
  const cmds = [];
  let cursorY = pageHeight - 48;

  const drawText = (text, x, y, fontKey, size, rgb = [0.133, 0.133, 0.133]) => {
    cmds.push(
      `BT /${fontKey} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfLiteral(sanitizePdfText(text))}) Tj ET`
    );
  };

  const fillRect = (x, y, w, h, rgb) => {
    cmds.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  const strokeRect = (x, y, w, h, rgb = [0.898, 0.906, 0.922]) => {
    cmds.push(`0.7 w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };

  drawText("StayScape", marginX, cursorY, "F2", 22, [1, 0.22, 0.361]);
  cursorY -= 18;
  drawText(
    `Official Booking & Payment Receipt  |  Booking #${booking.bookingId}`,
    marginX,
    cursorY,
    "F1",
    10,
    [0.42, 0.447, 0.502]
  );
  cursorY -= 20;

  const drawSection = (title, rows) => {
    const headerHeight = 26;
    fillRect(marginX, cursorY - headerHeight, contentWidth, headerHeight, [0.976, 0.98, 0.984]);
    strokeRect(marginX, cursorY - headerHeight, contentWidth, headerHeight);
    drawText(title, marginX + 10, cursorY - 17, "F2", 11, [0.133, 0.133, 0.133]);
    cursorY -= headerHeight;

    for (const [label, value, highlight] of rows) {
      const valueLines = wrapText(value, 54);
      const rowHeight = Math.max(24, valueLines.length * 13 + 11);
      strokeRect(marginX, cursorY - rowHeight, labelColWidth, rowHeight);
      strokeRect(marginX + labelColWidth, cursorY - rowHeight, contentWidth - labelColWidth, rowHeight);
      drawText(label, marginX + 10, cursorY - 16, "F2", 9.5, [0.42, 0.447, 0.502]);

      valueLines.forEach((line, idx) => {
        drawText(
          line,
          marginX + labelColWidth + 10,
          cursorY - 16 - idx * 13,
          highlight ? "F2" : "F1",
          highlight ? 11 : 9.5,
          [0.133, 0.133, 0.133]
        );
      });
      cursorY -= rowHeight;
    }

    cursorY -= 14;
  };

  drawSection("Booking & Customer Summary", [
    ["Booking ID", `#${booking.bookingId}`],
    ["Booking Date", formatDateTimeShort(booking.createdAt)],
    ["Booking Status", booking.bookingStatus || "-"],
    ["Customer Name", booking.customerName || "-"],
    ["Customer Email", booking.customerEmail || "-"],
  ]);

  drawSection("Property & Stay Details", [
    ["Property Name", booking.propertyTitle || "-"],
    ["Location", booking.propertyLocation || "-"],
    ["Nightly Rate", booking.pricePerNight != null ? formatAmountInr(booking.pricePerNight) : "-"],
    ["Check-in Date", formatDateShort(booking.checkInDate)],
    ["Check-out Date", formatDateShort(booking.checkOutDate)],
    ["Number of Nights", booking.nights != null ? `${booking.nights} night(s)` : "-"],
    ["Number of Guests", booking.guests != null ? `${booking.guests} guest(s)` : "-"],
  ]);

  drawSection("Payment Details", [
    ["Payment Status", booking.paymentStatus || "-"],
    ["Payment Reference ID", booking.razorpayPaymentId || "-"],
    ["Razorpay Order ID", booking.razorpayOrderId || "-"],
    ["Total Amount Paid", formatAmountInr(booking.totalAmount), true],
  ]);

  drawText(
    "Thank you for booking with StayScape. This receipt was generated from your verified reservation record.",
    marginX + 36,
    cursorY - 8,
    "F1",
    9,
    [0.42, 0.447, 0.502]
  );

  const streamContent = `${cmds.join("\n")}\n`;
  const encoder = new TextEncoder();
  const streamByteLength = encoder.encode(streamContent).length;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${streamByteLength} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  const header = "%PDF-1.4\n";
  let currentOffset = encoder.encode(header).length;
  const xrefEntries = ["0000000000 65535 f \n"];

  for (const obj of objects) {
    xrefEntries.push(`${String(currentOffset).padStart(10, "0")} 00000 n \n`);
    currentOffset += encoder.encode(obj).length;
  }

  const xrefOffset = currentOffset;
  const xrefSection = `xref\n0 ${objects.length + 1}\n${xrefEntries.join("")}`;
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const pdfString = `${header}${objects.join("")}${xrefSection}${trailer}`;
  return new Blob([encoder.encode(pdfString)], { type: "application/pdf" });
}

function triggerPdfDownload(pdfBlob, bookingId) {
  const objectUrl = window.URL.createObjectURL(pdfBlob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `StayScape-Receipt-Booking-${bookingId}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}

export async function downloadBookingReceipt(bookingId, bookingSnapshot = null) {
  const response = await fetch(
    `${API_BASE_URL}/api/payment/my-bookings/${bookingId}/receipt`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  if (response.ok) {
    const pdfBlob = await response.blob();
    triggerPdfDownload(pdfBlob, bookingId);
    return;
  }

  let errorMessage = `Unable to download receipt (${response.status})`;
  let isMissingBackendEndpoint = false;
  try {
    const errorBody = await response.json();
    if (
      response.status === 404 &&
      typeof errorBody?.message === "string" &&
      errorBody.message.includes("No static resource")
    ) {
      isMissingBackendEndpoint = true;
    } else if (errorBody?.message) {
      errorMessage = errorBody.message;
    }
  } catch {
    // Ignore JSON parse failure on non-JSON error responses
  }

  if (isMissingBackendEndpoint) {
    const { unauthorized, booking } = await fetchBookingDetails(bookingId);
    if (unauthorized) {
      throw new Error("Please log in to download this receipt.");
    }
    if (!booking) {
      throw new Error("Booking not found or access denied.");
    }

    const mergedBooking = bookingSnapshot
      ? { ...bookingSnapshot, ...booking }
      : booking;
    const pdfBlob = buildBookingReceiptPdfBlob(mergedBooking);
    triggerPdfDownload(pdfBlob, bookingId);
    return;
  }

  throw new Error(errorMessage);
}
