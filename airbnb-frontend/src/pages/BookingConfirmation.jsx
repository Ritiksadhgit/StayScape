import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CheckCircle2,
  CalendarDays,
  MapPin,
  Users,
  Moon,
  AlertCircle,
  ArrowRight,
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

function BookingConfirmation() {
  const { bookingId } = useParams();
  const [booking, setBooking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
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

    const loadConfirmedBooking = async () => {
      setIsLoading(true);
      setIsUnauthorized(false);
      setErrorMessage("");

      try {
        const { unauthorized, booking: data } = await fetchBookingDetails(bookingId);

        if (unauthorized) {
          if (isMounted) {
            setIsUnauthorized(true);
            setBooking(null);
          }
          return;
        }

        if (
          !data ||
          data.bookingStatus !== "CONFIRMED" ||
          data.paymentStatus !== "SUCCESS"
        ) {
          throw new Error(
            "This booking has not been confirmed with a verified payment."
          );
        }

        if (isMounted) {
          setBooking(data);
        }
      } catch (error) {
        if (isMounted) {
          setBooking(null);
          setErrorMessage(
            error.message || "Unable to verify confirmed booking details."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    if (bookingId) {
      loadConfirmedBooking();
    }

    return () => {
      isMounted = false;
    };
  }, [bookingId]);

  return (
    <div className="min-h-screen bg-[#f7f7f7] text-[#222222]">
      <Navbar />

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="animate-pulse rounded-[28px] border border-gray-200 bg-white p-8 shadow-sm">
            <div className="mx-auto h-14 w-14 rounded-full bg-gray-200" />
            <div className="mx-auto mt-4 h-6 w-1/2 rounded bg-gray-200" />
            <div className="mx-auto mt-2 h-4 w-2/3 rounded bg-gray-100" />
            <div className="mt-8 h-44 rounded-2xl bg-gray-100" />
          </div>
        ) : isUnauthorized ? (
          <div className="rounded-[28px] border border-gray-200 bg-white p-10 text-center shadow-sm">
            <h1 className="text-xl font-semibold text-gray-900">
              Log in to view your confirmation
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Your booking confirmation is private to your authenticated account.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex items-center rounded-xl bg-[#FF385C] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#e93150]"
            >
              Log in
            </Link>
          </div>
        ) : errorMessage ? (
          <div className="rounded-[28px] border border-red-200 bg-white p-8 shadow-sm">
            <div className="flex items-start gap-3 text-red-700">
              <AlertCircle size={22} className="mt-0.5 shrink-0" />
              <div>
                <h1 className="text-lg font-semibold">
                  Booking Confirmation Unavailable
                </h1>
                <p className="mt-1 text-sm">{errorMessage}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    to="/my-bookings"
                    className="rounded-xl bg-[#FF385C] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e93150]"
                  >
                    Go to My Bookings
                  </Link>
                  <Link
                    to="/"
                    className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                  >
                    Back to Home
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : booking ? (
          <div className="overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-[0_14px_40px_rgba(0,0,0,0.08)]">
            <div className="border-b border-emerald-100 bg-emerald-50/70 px-6 py-8 text-center sm:px-8">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 size={32} />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                Reservation Confirmed
              </p>
              <h1 className="mt-1.5 text-3xl font-bold text-gray-900">
                You’re going to {booking.propertyLocation || "your stay"}!
              </h1>
              <p className="mt-2 text-sm text-gray-600">
                Payment verified and Booking #{booking.bookingId} has been saved to your account.
              </p>
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex flex-col gap-5 rounded-2xl border border-gray-200 p-4 sm:flex-row sm:items-center">
                <img
                  src={booking.propertyImageUrl || FALLBACK_IMAGE}
                  alt={booking.propertyTitle || "Confirmed property"}
                  onError={(event) => {
                    event.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="h-32 w-full rounded-xl object-cover sm:w-44 sm:shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Booking #{booking.bookingId}
                  </span>
                  <h2 className="mt-1 text-xl font-semibold text-gray-900">
                    {booking.propertyTitle}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500">
                    <MapPin size={14} />
                    <span>{booking.propertyLocation}</span>
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 rounded-2xl bg-gray-50 p-4 text-sm sm:grid-cols-4">
                <div>
                  <span className="flex items-center gap-1 text-xs font-medium text-gray-500">
                    <CalendarDays size={13} />
                    Check-in
                  </span>
                  <p className="mt-1 font-semibold text-gray-900">
                    {formatBookingDate(booking.checkInDate)}
                  </p>
                </div>
                <div>
                  <span className="flex items-center gap-1 text-xs font-medium text-gray-500">
                    <CalendarDays size={13} />
                    Check-out
                  </span>
                  <p className="mt-1 font-semibold text-gray-900">
                    {formatBookingDate(booking.checkOutDate)}
                  </p>
                </div>
                <div>
                  <span className="flex items-center gap-1 text-xs font-medium text-gray-500">
                    <Moon size={13} />
                    Nights
                  </span>
                  <p className="mt-1 font-semibold text-gray-900">
                    {booking.nights} night{booking.nights > 1 ? "s" : ""}
                  </p>
                </div>
                <div>
                  <span className="flex items-center gap-1 text-xs font-medium text-gray-500">
                    <Users size={13} />
                    Guests
                  </span>
                  <p className="mt-1 font-semibold text-gray-900">
                    {booking.guests} guest{booking.guests > 1 ? "s" : ""}
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-3 rounded-2xl border border-gray-200 p-5 text-sm">
                <h3 className="font-semibold text-gray-900">Payment Summary</h3>
                <div className="flex items-center justify-between text-gray-600">
                  <span>Payment Status</span>
                  <span className="font-semibold text-emerald-700">
                    {booking.paymentStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between text-gray-600">
                  <span>Booking Status</span>
                  <span className="font-semibold text-emerald-700">
                    {booking.bookingStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between text-gray-600">
                  <span>Razorpay Payment ID</span>
                  <span className="font-mono text-xs font-semibold text-gray-900">
                    {booking.razorpayPaymentId || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-gray-600">
                  <span>Razorpay Order ID</span>
                  <span className="font-mono text-xs font-semibold text-gray-900">
                    {booking.razorpayOrderId || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-gray-200 pt-3 text-base font-bold text-gray-900">
                  <span>Total Amount Paid</span>
                  <span>
                    ₹{Number(booking.totalAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {receiptError && (
                <p className="mt-4 text-sm text-red-600" role="alert">
                  {receiptError}
                </p>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadReceipt}
                    disabled={isDownloadingReceipt}
                    className="inline-flex items-center gap-2 rounded-xl border border-gray-900 bg-gray-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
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
                  <Link
                    to={`/bookings/${booking.bookingId}`}
                    className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-800 transition hover:bg-gray-50"
                  >
                    View Booking Details
                  </Link>
                </div>
                <Link
                  to="/my-bookings"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF385C] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#e93150]"
                >
                  <span>Go to My Bookings</span>
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default BookingConfirmation;
