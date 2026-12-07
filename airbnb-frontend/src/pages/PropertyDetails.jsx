import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  MapPin,
  Users,
  Star,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
} from "lucide-react";
import Navbar from "../components/Navbar";

const API_BASE_URL = "http://localhost:8084";

const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addDaysToDateString = (dateStr, days) => {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().split("T")[0];
};

const parseUtcMillis = (dateStr) => {
  if (!dateStr) return null;
  const [year, month, day] = dateStr.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

const formatDisplayDate = (dateStr) => {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

function PropertyDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [property, setProperty] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [bookedRanges, setBookedRanges] = useState([]);

  const [checkInDate, setCheckInDate] = useState("");
  const [checkOutDate, setCheckOutDate] = useState("");
  const [guests, setGuests] = useState(1);

  const [paymentStage, setPaymentStage] = useState("idle"); // idle | creating | checkout | verifying
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const submissionLockRef = useRef(false);
  const paymentSucceededRef = useRef(false);
  const paymentFailedRef = useRef(false);

  const todayStr = getTodayDateString();
  const minCheckOutStr = checkInDate ? addDaysToDateString(checkInDate, 1) : addDaysToDateString(todayStr, 1);

  const fetchAvailability = useCallback(async () => {
    if (!id) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/payment/availability/${id}`);
      if (response.ok) {
        const data = await response.json();
        setBookedRanges(Array.isArray(data) ? data : []);
      }
    } catch {
      // Non-blocking availability fetch
    }
  }, [id]);

  useEffect(() => {
    let isMounted = true;

    const fetchInitialData = async () => {
      try {
        setIsLoading(true);
        const [propertyRes, userRes, availRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/properties/${id}`),
          fetch(`${API_BASE_URL}/api/auth/me`, { credentials: "include" }).catch(() => null),
          fetch(`${API_BASE_URL}/api/payment/availability/${id}`).catch(() => null),
        ]);

        if (!propertyRes.ok) {
          throw new Error("Property not found");
        }

        const propertyData = await propertyRes.json();
        if (!isMounted) return;
        setProperty(propertyData);

        if (userRes && userRes.ok) {
          const userData = await userRes.json();
          if (isMounted) setCurrentUser(userData);
        } else if (isMounted) {
          setCurrentUser(null);
        }

        if (availRes && availRes.ok) {
          const availData = await availRes.json();
          if (isMounted) setBookedRanges(Array.isArray(availData) ? availData : []);
        }
      } catch (error) {
        console.error("Error fetching property details:", error);
        if (isMounted) setProperty(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    if (id) {
      fetchInitialData();
    }

    return () => {
      isMounted = false;
    };
  }, [id]);

  const maxGuests = useMemo(() => {
    const capacity = Number(property?.guestCapacity || property?.guests || 4);
    return Number.isFinite(capacity) && capacity > 0 ? capacity : 4;
  }, [property]);

  const effectiveGuests = Math.min(Math.max(1, guests), maxGuests);

  const nights = useMemo(() => {
    const start = parseUtcMillis(checkInDate);
    const end = parseUtcMillis(checkOutDate);
    if (!start || !end || end <= start) return 0;
    return Math.round((end - start) / 86400000);
  }, [checkInDate, checkOutDate]);

  const pricePerNight = Number(property?.pricePerNight || 0);
  const totalAmount = nights > 0 ? nights * pricePerNight : 0;

  const hasOverlappingDates = useMemo(() => {
    if (!checkInDate || !checkOutDate || nights <= 0) return false;
    return bookedRanges.some(
      (range) => range.checkInDate < checkOutDate && range.checkOutDate > checkInDate
    );
  }, [bookedRanges, checkInDate, checkOutDate, nights]);

  const handleCheckInChange = (value) => {
    setCheckInDate(value);
    setErrorMessage("");
    setStatusMessage("");
    setConfirmedBooking(null);
    if (checkOutDate && value && checkOutDate <= value) {
      setCheckOutDate("");
    }
  };

  const handleCheckOutChange = (value) => {
    setCheckOutDate(value);
    setErrorMessage("");
    setStatusMessage("");
    setConfirmedBooking(null);
  };

  const validateBookingInputs = () => {
    if (!currentUser) {
      return "Please log in to your account before reserving this stay.";
    }
    if (!checkInDate || !checkOutDate) {
      return "Please select both check-in and check-out dates.";
    }
    if (checkInDate < todayStr) {
      return "Check-in date cannot be in the past.";
    }
    if (nights < 1) {
      return "Check-out date must be at least 1 night after check-in.";
    }
    if (hasOverlappingDates) {
      return "Selected dates overlap with an existing booking. Please choose different dates.";
    }
    if (effectiveGuests < 1 || effectiveGuests > maxGuests) {
      return `Please select between 1 and ${maxGuests} guest${maxGuests > 1 ? "s" : ""}.`;
    }
    return "";
  };

  const releaseSubmissionLock = () => {
    submissionLockRef.current = false;
    setPaymentStage("idle");
  };

  const handleReserve = async () => {
    if (submissionLockRef.current || paymentStage !== "idle") {
      return;
    }

    setErrorMessage("");
    setStatusMessage("");
    setConfirmedBooking(null);

    const validationError = validateBookingInputs();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    if (typeof window === "undefined" || typeof window.Razorpay !== "function") {
      setErrorMessage("Razorpay Checkout failed to load. Please refresh the page and try again.");
      return;
    }

    submissionLockRef.current = true;
    paymentSucceededRef.current = false;
    paymentFailedRef.current = false;
    setPaymentStage("creating");

    try {
      const orderResponse = await fetch(`${API_BASE_URL}/api/payment/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          propertyId: Number(id),
          checkInDate,
          checkOutDate,
          guests: effectiveGuests,
        }),
      });

      const orderData = await orderResponse.json().catch(() => ({}));

      if (!orderResponse.ok) {
        if (orderResponse.status === 401) {
          setCurrentUser(null);
        }
        setErrorMessage(orderData.message || "Unable to initiate booking order.");
        releaseSubmissionLock();
        return;
      }

      const razorpayKey = orderData.key || import.meta.env.VITE_RAZORPAY_KEY_ID || "";
      if (!orderData.orderId || !razorpayKey) {
        setErrorMessage("Payment gateway configuration is incomplete.");
        releaseSubmissionLock();
        return;
      }

      setPaymentStage("checkout");

      const options = {
        key: razorpayKey,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "StayScape",
        description: `${orderData.propertyTitle || property.title} (${orderData.nights} night${orderData.nights > 1 ? "s" : ""})`,
        order_id: orderData.orderId,
        prefill: {
          name: orderData.customerName || currentUser?.name || "",
          email: orderData.customerEmail || currentUser?.email || "",
        },
        notes: {
          propertyId: String(id),
          checkInDate,
          checkOutDate,
          guests: String(effectiveGuests),
        },
        theme: {
          color: "#FF385C",
        },
        modal: {
          ondismiss: () => {
            if (paymentSucceededRef.current) {
              return;
            }
            if (!paymentFailedRef.current) {
              setStatusMessage("Payment cancelled. Your booking was not saved.");
            }
            releaseSubmissionLock();
          },
        },
        handler: async (razorpayResponse) => {
          paymentSucceededRef.current = true;
          setPaymentStage("verifying");
          setErrorMessage("");
          setStatusMessage("");

          try {
            const verifyResponse = await fetch(`${API_BASE_URL}/api/payment/verify`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({
                razorpayOrderId: razorpayResponse.razorpay_order_id,
                razorpayPaymentId: razorpayResponse.razorpay_payment_id,
                razorpaySignature: razorpayResponse.razorpay_signature,
              }),
            });

            const verifyData = await verifyResponse.json().catch(() => ({}));

            if (verifyResponse.ok && verifyData.verified && verifyData.bookingId) {
              setConfirmedBooking(verifyData);
              setCheckInDate("");
              setCheckOutDate("");
              await fetchAvailability();
              navigate(`/booking-confirmation/${verifyData.bookingId}`);
            } else {
              setErrorMessage(
                verifyData.message || "Payment verification failed. Your booking was not confirmed."
              );
              await fetchAvailability();
            }
          } catch (verifyError) {
            console.error("Error verifying payment:", verifyError);
            setErrorMessage(
              "Unable to verify payment with the server. Please check your booking status."
            );
          } finally {
            releaseSubmissionLock();
          }
        },
      };

      const razorpayCheckout = new window.Razorpay(options);

      razorpayCheckout.on("payment.failed", (failedResponse) => {
        paymentFailedRef.current = true;
        const reason =
          failedResponse?.error?.description ||
          failedResponse?.error?.reason ||
          "Payment failed in Razorpay Checkout";

        setErrorMessage(`Payment failed: ${reason}. Please try again.`);
      });

      razorpayCheckout.open();
    } catch (error) {
      console.error("Error initiating Razorpay checkout:", error);
      setErrorMessage("Unable to connect to the payment service. Please try again.");
      releaseSubmissionLock();
    }
  };

  const isBusy = paymentStage !== "idle";

  const reserveButtonLabel = () => {
    switch (paymentStage) {
      case "creating":
        return "Preparing order...";
      case "checkout":
        return "Complete payment in popup...";
      case "verifying":
        return "Verifying payment...";
      default:
        return "Reserve";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <div className="flex min-h-[60vh] items-center justify-center">
          <p className="text-lg font-medium text-gray-600">Loading property details...</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-gray-800">Property not found</h2>
            <p className="mt-2 text-gray-500">The listing you are looking for does not exist.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#222222]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{property.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-gray-600">
            <div className="flex items-center gap-1">
              <Star size={16} className="fill-current text-[#222222]" />
              <span className="font-medium text-[#222222]">4.9</span>
            </div>
            <div className="flex items-center gap-1">
              <MapPin size={16} />
              <span>{property.location}</span>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-[28px] border border-gray-200 shadow-sm">
          <img
            src={property.imageUrl}
            alt={property.title}
            className="h-[420px] w-full object-cover sm:h-[520px]"
          />
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.7fr_0.9fr]">
          <div className="space-y-8">
            <section>
              <h2 className="text-2xl font-semibold">Entire place hosted by {property.hostName || "Host"}</h2>
              <div className="mt-3 flex flex-wrap gap-3 text-gray-700">
                <span>{maxGuests} guests</span>
                <span>•</span>
                <span>{property.bedrooms || 2} bedrooms</span>
                <span>•</span>
                <span>{property.bathrooms || 2} bathrooms</span>
              </div>
            </section>

            <div className="border-t border-gray-200 pt-6">
              <div className="mb-4 flex items-center gap-3">
                <Users size={22} className="text-gray-700" />
                <span className="text-lg font-medium">Guest capacity</span>
              </div>
              <p className="text-gray-600">
                {maxGuests} guests can comfortably stay in this space.
              </p>
            </div>

            <div className="border-t border-gray-200 pt-6">
              <h3 className="mb-3 text-xl font-semibold">About this place</h3>
              <p className="leading-7 text-gray-600">
                {property.description ||
                  "Enjoy a beautiful stay with modern amenities, a comfortable layout, and a scenic atmosphere designed for relaxation and memorable experiences."}
              </p>
            </div>
          </div>

          <aside className="lg:pl-6">
            <div className="sticky top-28 rounded-[28px] border border-gray-200 bg-white p-6 shadow-[0_12px_30px_rgba(0,0,0,0.08)]">
              <div className="flex items-end gap-2">
                <span className="text-3xl font-semibold">
                  ₹{pricePerNight.toLocaleString("en-IN")}
                </span>
                <span className="mb-1 text-gray-500">/ night</span>
              </div>

              <div className="mt-5 overflow-hidden rounded-2xl border border-gray-300 text-sm">
                <div className="grid grid-cols-2 divide-x divide-gray-300 border-b border-gray-300">
                  <label className="block cursor-pointer p-3">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                      Check-in
                    </span>
                    <input
                      type="date"
                      value={checkInDate}
                      min={todayStr}
                      disabled={isBusy}
                      onChange={(event) => handleCheckInChange(event.target.value)}
                      aria-label="Check-in date"
                      className="mt-1 w-full bg-transparent text-sm font-medium text-[#222222] outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </label>

                  <label className="block cursor-pointer p-3">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                      Check-out
                    </span>
                    <input
                      type="date"
                      value={checkOutDate}
                      min={minCheckOutStr}
                      disabled={isBusy}
                      onChange={(event) => handleCheckOutChange(event.target.value)}
                      aria-label="Check-out date"
                      className="mt-1 w-full bg-transparent text-sm font-medium text-[#222222] outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between p-3">
                  <div>
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-700">
                      Guests
                    </span>
                    <span className="mt-0.5 block font-medium text-[#222222]">
                      {effectiveGuests} guest{effectiveGuests > 1 ? "s" : ""}
                      <span className="ml-1.5 text-xs font-normal text-gray-500">
                        (max {maxGuests})
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease guests"
                      disabled={isBusy || effectiveGuests <= 1}
                      onClick={() => setGuests(Math.max(1, effectiveGuests - 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-gray-700 transition hover:border-gray-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Increase guests"
                      disabled={isBusy || effectiveGuests >= maxGuests}
                      onClick={() => setGuests(Math.min(maxGuests, effectiveGuests + 1))}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-gray-700 transition hover:border-gray-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {currentUser ? (
                <p className="mt-3 text-xs text-gray-500">
                  Booking as <span className="font-medium text-gray-800">{currentUser.name}</span> ({currentUser.email})
                </p>
              ) : (
                <p className="mt-3 text-xs text-gray-500">
                  <Link to="/login" className="font-semibold text-[#FF385C] hover:underline">
                    Log in
                  </Link>{" "}
                  to complete your reservation.
                </p>
              )}

              {bookedRanges.length > 0 && (
                <div className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600">
                  <div className="flex items-center gap-1.5 font-medium text-gray-700">
                    <Calendar size={13} />
                    <span>Unavailable dates</span>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {bookedRanges.slice(0, 3).map((range, index) => (
                      <p key={`${range.checkInDate}-${range.checkOutDate}-${index}`}>
                        {formatDisplayDate(range.checkInDate)} – {formatDisplayDate(range.checkOutDate)}
                      </p>
                    ))}
                    {bookedRanges.length > 3 && (
                      <p className="text-gray-500">+{bookedRanges.length - 3} more booked range(s)</p>
                    )}
                  </div>
                </div>
              )}

              {hasOverlappingDates && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>Those dates overlap an existing booking. Choose different dates.</span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                >
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  <div>
                    <p>{errorMessage}</p>
                    {!currentUser && (
                      <Link
                        to="/login"
                        className="mt-1 inline-block text-xs font-semibold text-[#FF385C] underline"
                      >
                        Go to Login
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800"
                >
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  <p>{statusMessage}</p>
                </div>
              )}

              {confirmedBooking && (
                <div
                  role="status"
                  className="mt-4 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
                >
                  <div className="flex items-center gap-2 font-semibold text-green-900">
                    <CheckCircle2 size={18} className="shrink-0 text-green-600" />
                    <span>Booking Confirmed!</span>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-green-800">
                    <p>
                      Booking ID: <span className="font-semibold">#{confirmedBooking.bookingId}</span>
                    </p>
                    <p>
                      Order ID:{" "}
                      <span className="font-mono font-semibold">
                        {confirmedBooking.razorpayOrderId}
                      </span>
                    </p>
                    <p>
                      Payment ID:{" "}
                      <span className="font-mono font-semibold">
                        {confirmedBooking.razorpayPaymentId}
                      </span>
                    </p>
                    <p>
                      Dates: {formatDisplayDate(confirmedBooking.checkInDate)} –{" "}
                      {formatDisplayDate(confirmedBooking.checkOutDate)} ({confirmedBooking.nights}{" "}
                      night{confirmedBooking.nights > 1 ? "s" : ""})
                    </p>
                    <p>
                      Guests: <span className="font-semibold">{confirmedBooking.guests}</span>
                    </p>
                    <p>
                      Amount Paid:{" "}
                      <span className="font-semibold">
                        ₹{Number(confirmedBooking.totalAmount || 0).toLocaleString("en-IN")}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleReserve}
                disabled={isBusy || hasOverlappingDates}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF385C] px-4 py-3 text-base font-semibold text-white transition hover:bg-[#e93150] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isBusy && <Loader2 size={18} className="animate-spin" />}
                <span>{reserveButtonLabel()}</span>
              </button>

              {nights > 0 ? (
                <div className="mt-5 space-y-3 border-t border-gray-200 pt-4 text-sm">
                  <div className="flex items-center justify-between text-gray-600">
                    <span>
                      ₹{pricePerNight.toLocaleString("en-IN")} × {nights} night{nights > 1 ? "s" : ""}
                    </span>
                    <span className="font-medium text-[#222222]">
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-gray-200 pt-3 text-base font-semibold text-[#222222]">
                    <span>Total</span>
                    <span>₹{totalAmount.toLocaleString("en-IN")}</span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-center text-sm text-gray-500">You won’t be charged yet</p>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default PropertyDetails;
