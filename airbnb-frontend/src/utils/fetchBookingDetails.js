const API_BASE_URL = "http://localhost:8084";

export async function fetchBookingDetails(bookingId) {
  const response = await fetch(
    `${API_BASE_URL}/api/payment/my-bookings/${bookingId}`,
    { credentials: "include" }
  );

  if (response.status === 401) {
    return { unauthorized: true, booking: null };
  }

  const data = await response.json().catch(() => ({}));

  if (response.ok) {
    return { unauthorized: false, booking: data };
  }

  // Fallback for backends that expose GET /api/payment/my-bookings without /{bookingId}
  const isMissingRoute =
    response.status === 404 &&
    typeof data?.message === "string" &&
    data.message.includes("No static resource");

  if (!isMissingRoute) {
    throw new Error(
      data.message || `Unable to load booking details (${response.status})`
    );
  }

  const listResponse = await fetch(`${API_BASE_URL}/api/payment/my-bookings`, {
    credentials: "include",
  });

  if (listResponse.status === 401) {
    return { unauthorized: true, booking: null };
  }

  if (!listResponse.ok) {
    const listErr = await listResponse.json().catch(() => ({}));
    throw new Error(
      listErr.message || `Unable to load bookings (${listResponse.status})`
    );
  }

  const bookings = await listResponse.json();
  const match = Array.isArray(bookings)
    ? bookings.find((item) => String(item.bookingId) === String(bookingId))
    : null;

  if (!match) {
    throw new Error("Booking not found or you are not authorized to view it.");
  }

  const [propertyRes, userRes] = await Promise.all([
    match.propertyId
      ? fetch(`${API_BASE_URL}/api/properties/${match.propertyId}`).catch(() => null)
      : Promise.resolve(null),
    fetch(`${API_BASE_URL}/api/auth/me`, { credentials: "include" }).catch(() => null),
  ]);

  const propertyData =
    propertyRes && propertyRes.ok ? await propertyRes.json().catch(() => null) : null;
  const userData =
    userRes && userRes.ok ? await userRes.json().catch(() => null) : null;

  return {
    unauthorized: false,
    booking: {
      ...match,
      propertyImageUrl: match.propertyImageUrl || propertyData?.imageUrl || null,
      propertyDescription: propertyData?.description || null,
      pricePerNight: propertyData?.pricePerNight ?? null,
      guestCapacity: propertyData?.guestCapacity ?? null,
      customerName: userData?.name || null,
      customerEmail: userData?.email || null,
    },
  };
}
