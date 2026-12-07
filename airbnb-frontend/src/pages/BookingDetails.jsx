import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Users,
  Moon,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  UserRound,
  ReceiptText,
  Download,
  Loader2,
} from "lucide-react";
import Navbar from "../components/Navbar";
import { downloadBookingReceipt } from "../utils/downloadReceipt";
import { fetchBookingDetails } from "../utils/fetchBookingDetails";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80";

const formatBookingDate = (dateStr) => {
  if (!dateStr) return "—";
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return dateStr;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const formatDateTime = (dateTimeStr) => {
  if (!dateTimeStr) return "—";
  const parsed = new Date(dateTimeStr);
  if (Number.isNaN(parsed.getTime())) return dateTimeStr;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusBadgeClass = (status) => {
  switch ((status || "").toUpperCase()) {
    case "CONFIRMED":
    case "SUCCESS":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "FAILED":
    case "CANCELLED":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
};

function BookingDetails() {
  const { bookingId } = useParams();
  const [booking, setBooking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState("");

  const handleDownloadReceipt = async () => {
    if (!booking?.bookingId || isDownloadingReceipt) return;
    setIsDownloadingReceipt(true);
    setReceiptError("");
    try {
      await downloadBookingReceipt(booking.bookingId, booking);
    } catch (error) {
      setReceiptError(error.message || "Unable to download receipt.");
    } finally {
      setIsDownloadingReceipt(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const loadBookingDetails = async () => {
      setIsLoading(true);
      setIsUnauthorized(false);
      setErrorMessage("");

      try {
        const { unauthorized, booking: details } = await fetchBookingDetails(bookingId);

        if (unauthorized) {
          if (isMounted) {
            setIsUnauthorized(true);
            setBooking(null);
          }
          return;
        }

        if (isMounted) {
          setBooking(details);
        }
      } catch (error) {
        if (isMounted) {
          setBooking(null);
          setErrorMessage(error.message || "Unable to load booking details.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    if (bookingId) {
      loadBookingDetails();
    }

    return () => {
      isMounted = false;
    };
  }, [bookingId, reloadTick]);

  return (
    <div className="min-h-screen bg-[#f7f7f7] text-[#222222]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <Link
          to="/my-bookings"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-gray-700 transition hover:text-gray-900"
        >
          <ArrowLeft size={16} />
          <span>Back to My Bookings</span>
        </Link>

        {isLoading ? (
          <div className="animate-pulse rounded-[28px] border border-gray-200 bg-white p-6 shadow-sm">
            <div className="h-64 w-full rounded-2xl bg-gray-200" />
            <div className="mt-6 h-6 w-1/3 rounded bg-gray-200" />
            <div className="mt-3 h-4 w-1/4 rounded bg-gray-100" />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="h-28 rounded-2xl bg-gray-100" />
              <div className="h-28 rounded-2xl bg-gray-100" />
            </div>
          </div>
        ) : isUnauthorized ? (
          <div className="rounded-[28px] border border-gray-200 bg-white p-10 text-center shadow-sm">
            <h1 className="text-xl font-semibold text-gray-900">
              Please log in to view this booking
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Only the authenticated guest who made this reservation can access its details.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center rounded-xl bg-[#FF385C] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#e93150]"
            >
              Log in
            </Link>
          </div>
        ) : errorMessage ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
            <div className="flex items-start gap-3">
              <AlertCircle size={20} className="mt-0.5 shrink-0" />
              <div className="flex-1">
                <h1 className="font-semibold">Unable to view booking</h1>
                <p className="mt-1 text-sm">{errorMessage}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setReloadTick((tick) => tick + 1)}
                    className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                  >
                    Try again
                  </button>
                  <Link
                    to="/my-bookings"
                    className="rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                  >
                    Go to My Bookings
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : booking ? (
          <div className="space-y-6">
            <section className="overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-[0_8px_28px_rgba(0,0,0,0.06)]">
              <div className="grid md:grid-cols-[1.15fr_1.45fr]">
                <div className="h-64 bg-gray-100 md:h-full">
                  <img
                    src={booking.propertyImageUrl || FALLBACK_IMAGE}
                    alt={booking.propertyTitle || "Booked property"}
                    onError={(event) => {
                      event.currentTarget.src = FALLBACK_IMAGE;
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#FF385C]">
                        Reservation #{booking.bookingId}
                      </p>
                      <h1 className="mt-1.5 text-2xl font-bold text-gray-900">
                        {booking.propertyTitle}
                      </h1>
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500">
                        <MapPin size={15} />
                        <span>{booking.propertyLocation}</span>
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusBadgeClass(
                        booking.bookingStatus
                      )}`}
                    >
                      <CheckCircle2 size={13} />
                      {booking.bookingStatus}
                    </span>
                  </div>

                  {booking.propertyDescription && (
                    <p className="mt-4 text-sm leading-6 text-gray-600">
                      {booking.propertyDescription}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-gray-100 pt-4 text-sm text-gray-700">
                    {booking.pricePerNight != null && (
                      <span>
                        <strong className="text-gray-900">
                          ₹{Number(booking.pricePerNight).toLocaleString("en-IN")}
                        </strong>{" "}
                        / night
                      </span>
                    )}
                    {booking.guestCapacity != null && (
                      <span>• Max {booking.guestCapacity} guests</span>
                    )}
                    <span>• Booked on {formatDateTime(booking.createdAt)}</span>
                  </div>
                </div>
              </div>
            </section>

            <div className="grid gap-6 md:grid-cols-2">
              <section className="rounded-[24px] border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                  <CalendarDays size={19} className="text-[#FF385C]" />
                  <span>Stay & Guest Details</span>
                </h2>

                <dl className="mt-5 space-y-4 text-sm">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="text-gray-500">Check-in</dt>
                    <dd className="font-semibold text-gray-900">
                      {formatBookingDate(booking.checkInDate)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="text-gray-500">Check-out</dt>
                    <dd className="font-semibold text-gray-900">
                      {formatBookingDate(booking.checkOutDate)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <Moon size={14} />
                      Nights
                    </dt>
                    <dd className="font-semibold text-gray-900">
                      {booking.nights} night{booking.nights > 1 ? "s" : ""}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <Users size={14} />
                      Guests
                    </dt>
                    <dd className="font-semibold text-gray-900">
                      {booking.guests} guest{booking.guests > 1 ? "s" : ""}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <UserRound size={14} />
                      Guest Name
                    </dt>
                    <dd className="text-right font-semibold text-gray-900">
                      <div>{booking.customerName || "—"}</div>
                      {booking.customerEmail && (
                        <div className="text-xs font-normal text-gray-500">
                          {booking.customerEmail}
                        </div>
                      )}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-[24px] border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                  <CreditCard size={19} className="text-[#FF385C]" />
                  <span>Payment Summary</span>
                </h2>

                <dl className="mt-5 space-y-4 text-sm">
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="text-gray-500">Booking ID</dt>
                    <dd className="font-semibold text-gray-900">#{booking.bookingId}</dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="text-gray-500">Payment Status</dt>
                    <dd>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(
                          booking.paymentStatus
                        )}`}
                      >
                        {booking.paymentStatus || "UNKNOWN"}
                      </span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="text-gray-500">Razorpay Payment ID</dt>
                    <dd className="font-mono text-xs font-semibold text-gray-900">
                      {booking.razorpayPaymentId || "Not available"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <dt className="text-gray-500">Razorpay Order ID</dt>
                    <dd className="font-mono text-xs font-semibold text-gray-900">
                      {booking.razorpayOrderId || "Not available"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-base">
                    <dt className="font-semibold text-gray-900">Total Paid</dt>
                    <dd className="text-xl font-bold text-gray-900">
                      ₹{Number(booking.totalAmount || 0).toLocaleString("en-IN")}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            <div className="rounded-[24px] border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-sm text-gray-600">
                  <ReceiptText size={20} className="text-gray-700" />
                  <span>Need a copy for your records or expense reimbursement?</span>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadReceipt}
                    disabled={isDownloadingReceipt}
                    className="inline-flex items-center gap-2 rounded-xl border border-gray-900 bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isDownloadingReceipt ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Download size={16} />
                    )}
                    <span>
                      {isDownloadingReceipt ? "Generating PDF..." : "Download Receipt"}
                    </span>
                  </button>
                  {booking.propertyId && (
                    <Link
                      to={`/property/${booking.propertyId}`}
                      className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                    >
                      View Property
                    </Link>
                  )}
                  <Link
                    to="/my-bookings"
                    className="rounded-xl bg-[#FF385C] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e93150]"
                  >
                    All Bookings
                  </Link>
                </div>
              </div>
              {receiptError && (
                <p className="mt-3 text-sm text-red-600" role="alert">
                  {receiptError}
                </p>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default BookingDetails;
