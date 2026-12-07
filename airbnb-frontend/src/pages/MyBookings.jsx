import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  MapPin,
  Users,
  Moon,
  AlertCircle,
  ArrowRight,
  Luggage,
} from "lucide-react";
import Navbar from "../components/Navbar";

const API_BASE_URL = "http://localhost:8084";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80";

const formatBookingDate = (dateStr) => {
  if (!dateStr) return "—";
  const [year, month, day] = dateStr.split("-").map(Number);
  if (!year || !month || !day) return dateStr;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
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

function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let isMounted = true;

    const loadBookings = async () => {
      setIsLoading(true);
      setIsUnauthorized(false);
      setErrorMessage("");

      try {
        const response = await fetch(`${API_BASE_URL}/api/payment/my-bookings`, {
          credentials: "include",
        });

        if (response.status === 401) {
          if (isMounted) {
            setIsUnauthorized(true);
            setBookings([]);
          }
          return;
        }

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.message || `Unable to load bookings (${response.status})`);
        }

        const data = await response.json();
        const bookingList = Array.isArray(data) ? data : [];

        const needsImageLookup = bookingList.some(
          (item) => item.propertyId && !item.propertyImageUrl
        );

        if (needsImageLookup) {
          try {
            const propRes = await fetch(`${API_BASE_URL}/api/properties`);
            if (propRes.ok) {
              const props = await propRes.json();
              if (Array.isArray(props) && isMounted) {
                const imageMap = new Map(
                  props.map((prop) => [prop.id, prop.imageUrl])
                );
                setBookings(
                  bookingList.map((item) => ({
                    ...item,
                    propertyImageUrl:
                      item.propertyImageUrl || imageMap.get(item.propertyId) || "",
                  }))
                );
                return;
              }
            }
          } catch {
            // Fallback silently to default image
          }
        }

        if (isMounted) {
          setBookings(bookingList);
        }
      } catch (error) {
        if (isMounted) {
          setBookings([]);
          setErrorMessage(error.message || "Failed to load your bookings.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadBookings();

    return () => {
      isMounted = false;
    };
  }, [reloadTick]);

  return (
    <div className="min-h-screen bg-[#f7f7f7] text-[#222222]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#FF385C]">
              Trips & reservations
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              View your confirmed stays, payment statuses, and booking receipts.
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 shadow-sm transition hover:bg-gray-50"
          >
            Explore stays
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="animate-pulse overflow-hidden rounded-[24px] border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col gap-5 sm:flex-row">
                  <div className="h-44 w-full rounded-2xl bg-gray-200 sm:w-64 sm:shrink-0" />
                  <div className="flex-1 space-y-3 py-1">
                    <div className="h-5 w-1/3 rounded bg-gray-200" />
                    <div className="h-4 w-1/4 rounded bg-gray-100" />
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="h-10 rounded-xl bg-gray-100" />
                      <div className="h-10 rounded-xl bg-gray-100" />
                      <div className="h-10 rounded-xl bg-gray-100" />
                      <div className="h-10 rounded-xl bg-gray-100" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : isUnauthorized ? (
          <div className="rounded-[28px] border border-gray-200 bg-white p-10 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-gray-900">
              Log in to view your bookings
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Sign in to see your upcoming trips, payment receipts, and reservation details.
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
                <h2 className="font-semibold">Unable to load bookings</h2>
                <p className="mt-1 text-sm">{errorMessage}</p>
                <button
                  type="button"
                  onClick={() => setReloadTick((tick) => tick + 1)}
                  className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Try again
                </button>
              </div>
            </div>
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-[28px] border border-gray-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-[#FF385C]">
              <Luggage size={26} />
            </div>
            <h2 className="mt-4 text-xl font-semibold text-gray-900">
              No bookings yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              When you reserve a stay and complete payment, your confirmed bookings and receipts will appear here.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center rounded-xl bg-[#FF385C] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#e93150]"
            >
              Browse properties
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {bookings.map((booking) => (
              <article
                key={booking.bookingId}
                className="overflow-hidden rounded-[24px] border border-gray-200 bg-white p-5 shadow-[0_6px_24px_rgba(0,0,0,0.05)] transition hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)]"
              >
                <div className="flex flex-col gap-5 md:flex-row">
                  <Link
                    to={`/property/${booking.propertyId}`}
                    className="block h-48 w-full shrink-0 overflow-hidden rounded-2xl bg-gray-100 md:h-auto md:w-64"
                  >
                    <img
                      src={booking.propertyImageUrl || FALLBACK_IMAGE}
                      alt={booking.propertyTitle || "Booked property"}
                      onError={(event) => {
                        event.currentTarget.src = FALLBACK_IMAGE;
                      }}
                      className="h-full w-full object-cover transition duration-300 hover:scale-105"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                            Booking #{booking.bookingId}
                          </span>
                          <h2 className="mt-1 truncate text-xl font-semibold text-gray-900">
                            {booking.propertyTitle || "Property"}
                          </h2>
                          <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">
                            <MapPin size={14} className="shrink-0" />
                            <span className="truncate">
                              {booking.propertyLocation || "Location unavailable"}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span
                            className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusBadgeClass(
                              booking.bookingStatus
                            )}`}
                          >
                            Booking: {booking.bookingStatus || "UNKNOWN"}
                          </span>
                          <span
                            className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusBadgeClass(
                              booking.paymentStatus
                            )}`}
                          >
                            Payment: {booking.paymentStatus || "UNKNOWN"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-gray-50 p-3.5 text-sm sm:grid-cols-4">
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
                            <Users size={13} />
                            Guests
                          </span>
                          <p className="mt-1 font-semibold text-gray-900">
                            {booking.guests ?? 1} guest{(booking.guests ?? 1) > 1 ? "s" : ""}
                          </p>
                        </div>
                        <div>
                          <span className="flex items-center gap-1 text-xs font-medium text-gray-500">
                            <Moon size={13} />
                            Duration
                          </span>
                          <p className="mt-1 font-semibold text-gray-900">
                            {booking.nights ?? 1} night{(booking.nights ?? 1) > 1 ? "s" : ""}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-4">
                      <div>
                        <span className="block text-xs text-gray-500">Total amount paid</span>
                        <span className="text-xl font-bold text-gray-900">
                          ₹{Number(booking.totalAmount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>

                      <Link
                        to={`/bookings/${booking.bookingId}`}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#FF385C] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#e93150]"
                      >
                        <span>View Details</span>
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default MyBookings;
