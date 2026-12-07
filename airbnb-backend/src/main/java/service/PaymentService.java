package service;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import com.razorpay.Utils;
import entity.Booking;
import entity.Payment;
import entity.Property;
import entity.User;
import jakarta.servlet.http.HttpSession;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.Serializable;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import repository.BookingRepository;
import repository.PaymentRepository;
import repository.PropertyRepository;
import repository.UserRepository;

@Service
public class PaymentService {

    private static final String SESSION_PENDING_ORDERS_KEY = "pendingBookingOrders";
    private static final int MAX_NIGHTS = 365;

    private final RazorpayClient razorpayClient;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final PropertyRepository propertyRepository;
    private final UserRepository userRepository;

    @Value("${razorpay.key.id}")
    private String razorpayKeyId;

    @Value("${razorpay.key.secret}")
    private String razorpayKeySecret;

    @Autowired
    public PaymentService(
            RazorpayClient razorpayClient,
            BookingRepository bookingRepository,
            PaymentRepository paymentRepository,
            PropertyRepository propertyRepository,
            UserRepository userRepository) {
        this.razorpayClient = razorpayClient;
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.propertyRepository = propertyRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public CreateOrderResponse createOrder(
            Long authenticatedUserId,
            CreateOrderRequest request,
            HttpSession session) {
        if (authenticatedUserId == null) {
            throw new PaymentException(HttpStatus.UNAUTHORIZED, "Please log in to continue with your booking.");
        }
        if (request == null || request.propertyId() == null) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Property ID is required.");
        }
        if (request.checkInDate() == null || request.checkOutDate() == null) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Check-in and check-out dates are required.");
        }
        if (request.guests() == null || request.guests() < 1) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "At least 1 guest is required.");
        }
        if (isBlank(razorpayKeyId) || isBlank(razorpayKeySecret)) {
            throw new PaymentException(HttpStatus.INTERNAL_SERVER_ERROR, "Payment gateway is not configured.");
        }

        LocalDate today = LocalDate.now();
        if (request.checkInDate().isBefore(today)) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Check-in date cannot be in the past.");
        }
        if (!request.checkOutDate().isAfter(request.checkInDate())) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Check-out date must be after check-in date.");
        }

        long nightsLong = ChronoUnit.DAYS.between(request.checkInDate(), request.checkOutDate());
        if (nightsLong < 1 || nightsLong > MAX_NIGHTS) {
            throw new PaymentException(
                    HttpStatus.BAD_REQUEST,
                    "Stay duration must be between 1 and " + MAX_NIGHTS + " nights."
            );
        }

        User user = userRepository.findById(authenticatedUserId)
                .orElseThrow(() -> new PaymentException(HttpStatus.UNAUTHORIZED, "Authenticated user not found."));

        Property property = propertyRepository.findById(request.propertyId())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND, "Property not found."));

        int maxGuests = property.getGuestCapacity() != null && property.getGuestCapacity() > 0
                ? property.getGuestCapacity()
                : 1;
        if (request.guests() > maxGuests) {
            throw new PaymentException(
                    HttpStatus.BAD_REQUEST,
                    "This property accommodates up to " + maxGuests + " guest" + (maxGuests > 1 ? "s" : "") + "."
            );
        }

        if (property.getPricePerNight() == null || property.getPricePerNight() <= 0) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Property nightly price is invalid.");
        }

        List<Booking> confirmedOverlaps = bookingRepository.findOverlappingConfirmedBookings(
                property.getId(),
                request.checkInDate(),
                request.checkOutDate()
        );
        if (!confirmedOverlaps.isEmpty()) {
            throw new PaymentException(
                    HttpStatus.CONFLICT,
                    "Selected dates are already booked. Please choose different dates."
            );
        }

        BigDecimal pricePerNight = BigDecimal.valueOf(property.getPricePerNight());
        BigDecimal totalAmount = pricePerNight
                .multiply(BigDecimal.valueOf(nightsLong))
                .setScale(2, RoundingMode.HALF_UP);
        long amountInPaise = totalAmount.multiply(BigDecimal.valueOf(100)).longValueExact();

        if (amountInPaise < 100) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Minimum booking amount is ₹1.");
        }

        String razorpayOrderId;
        try {
            JSONObject orderRequest = new JSONObject();
            orderRequest.put("amount", amountInPaise);
            orderRequest.put("currency", "INR");
            orderRequest.put("receipt", "stay_" + property.getId() + "_" + user.getId() + "_" + System.currentTimeMillis());

            JSONObject notes = new JSONObject();
            notes.put("propertyId", String.valueOf(property.getId()));
            notes.put("userId", String.valueOf(user.getId()));
            notes.put("checkInDate", request.checkInDate().toString());
            notes.put("checkOutDate", request.checkOutDate().toString());
            notes.put("guests", String.valueOf(request.guests()));
            notes.put("nights", String.valueOf(nightsLong));
            notes.put("totalAmount", totalAmount.toPlainString());
            orderRequest.put("notes", notes);

            Order order = createRazorpayOrder(orderRequest);
            razorpayOrderId = order.get("id");
        } catch (RazorpayException ex) {
            throw new PaymentException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to initiate Razorpay order: " + ex.getMessage()
            );
        }

        PendingBookingIntent intent = new PendingBookingIntent(
                user.getId(),
                property.getId(),
                request.checkInDate(),
                request.checkOutDate(),
                request.guests(),
                (int) nightsLong,
                totalAmount.doubleValue(),
                LocalDateTime.now()
        );
        storePendingIntent(session, razorpayOrderId, intent);

        return new CreateOrderResponse(
                razorpayOrderId,
                amountInPaise,
                totalAmount.doubleValue(),
                "INR",
                razorpayKeyId,
                (int) nightsLong,
                request.guests(),
                property.getPricePerNight(),
                property.getTitle(),
                user.getName(),
                user.getEmail(),
                request.checkInDate(),
                request.checkOutDate()
        );
    }

    @Transactional
    public VerifyPaymentResponse verifyPayment(
            Long authenticatedUserId,
            VerifyPaymentRequest request,
            HttpSession session) {
        if (authenticatedUserId == null) {
            throw new PaymentException(HttpStatus.UNAUTHORIZED, "Please log in to verify payment.");
        }
        if (request == null
                || isBlank(request.razorpayOrderId())
                || isBlank(request.razorpayPaymentId())
                || isBlank(request.razorpaySignature())) {
            throw new PaymentException(
                    HttpStatus.BAD_REQUEST,
                    "Razorpay order ID, payment ID, and signature are required."
            );
        }

        String orderId = request.razorpayOrderId().trim();
        String paymentId = request.razorpayPaymentId().trim();
        String signature = request.razorpaySignature().trim();

        // Prevent duplicate bookings for the same Razorpay payment or order
        Optional<Payment> existingByPaymentId = paymentRepository.findByRazorpayPaymentId(paymentId);
        if (existingByPaymentId.isPresent()) {
            return handleExistingPayment(existingByPaymentId.get(), authenticatedUserId, orderId, paymentId);
        }

        Optional<Payment> existingByOrderId = paymentRepository.findByRazorpayOrderId(orderId);
        if (existingByOrderId.isPresent()) {
            return handleExistingPayment(existingByOrderId.get(), authenticatedUserId, orderId, paymentId);
        }

        // Verify signature server-side BEFORE persisting any booking/payment
        boolean signatureValid = verifyRazorpaySignature(orderId, paymentId, signature);
        if (!signatureValid) {
            return new VerifyPaymentResponse(
                    false,
                    HttpStatus.BAD_REQUEST.value(),
                    "Payment signature verification failed. Booking was not saved.",
                    null,
                    authenticatedUserId,
                    null,
                    null,
                    "NOT_SAVED",
                    "FAILED",
                    orderId,
                    paymentId,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null
            );
        }

        PendingBookingIntent intent = resolvePendingIntent(session, orderId);
        if (!intent.userId().equals(authenticatedUserId)) {
            throw new PaymentException(HttpStatus.FORBIDDEN, "You are not authorized to confirm this booking.");
        }

        User user = userRepository.findById(authenticatedUserId)
                .orElseThrow(() -> new PaymentException(HttpStatus.UNAUTHORIZED, "Authenticated user not found."));

        Property property = propertyRepository.findByIdForUpdate(intent.propertyId())
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND, "Property not found."));

        List<Booking> confirmedOverlaps = bookingRepository.findOverlappingConfirmedBookings(
                property.getId(),
                intent.checkInDate(),
                intent.checkOutDate()
        );
        if (!confirmedOverlaps.isEmpty()) {
            throw new PaymentException(
                    HttpStatus.CONFLICT,
                    "Selected dates were just booked by another guest before verification completed."
            );
        }

        long nightsLong = ChronoUnit.DAYS.between(intent.checkInDate(), intent.checkOutDate());
        if (nightsLong < 1) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Invalid stay dates.");
        }

        BigDecimal authoritativeTotal = BigDecimal.valueOf(property.getPricePerNight())
                .multiply(BigDecimal.valueOf(nightsLong))
                .setScale(2, RoundingMode.HALF_UP);

        LocalDateTime now = LocalDateTime.now();

        Booking booking = new Booking();
        booking.setUser(user);
        booking.setProperty(property);
        booking.setCheckInDate(intent.checkInDate());
        booking.setCheckOutDate(intent.checkOutDate());
        booking.setGuests(intent.guests());
        booking.setNights((int) nightsLong);
        booking.setTotalAmount(authoritativeTotal.doubleValue());
        booking.setBookingStatus("CONFIRMED");
        booking.setCreatedAt(now);

        Booking savedBooking = bookingRepository.save(booking);

        Payment payment = new Payment();
        payment.setBooking(savedBooking);
        payment.setRazorpayOrderId(orderId);
        payment.setRazorpayPaymentId(paymentId);
        payment.setRazorpaySignature(signature);
        payment.setPaymentStatus("SUCCESS");
        payment.setAmount(authoritativeTotal.doubleValue());
        payment.setCreatedAt(now);
        payment.setUpdatedAt(now);

        Payment savedPayment = paymentRepository.save(payment);

        removePendingIntent(session, orderId);

        return buildVerifyResponse(
                true,
                HttpStatus.OK.value(),
                "Payment verified and booking confirmed!",
                savedBooking,
                savedPayment
        );
    }

    @Transactional(readOnly = true)
    public List<BookedRangeResponse> getPropertyAvailability(Long propertyId) {
        if (!propertyRepository.existsById(propertyId)) {
            throw new PaymentException(HttpStatus.NOT_FOUND, "Property not found.");
        }

        return bookingRepository.findUpcomingConfirmedBookings(propertyId, LocalDate.now())
                .stream()
                .map(booking -> new BookedRangeResponse(
                        booking.getCheckInDate(),
                        booking.getCheckOutDate(),
                        booking.getBookingStatus()
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<UserBookingResponse> getUserBookings(Long authenticatedUserId) {
        if (authenticatedUserId == null) {
            throw new PaymentException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }

        return bookingRepository.findByUserIdOrderByCreatedAtDesc(authenticatedUserId)
                .stream()
                .map(booking -> {
                    Payment payment = paymentRepository.findByBookingId(booking.getId()).orElse(null);
                    return new UserBookingResponse(
                            booking.getId(),
                            booking.getProperty() != null ? booking.getProperty().getId() : null,
                            booking.getProperty() != null ? booking.getProperty().getTitle() : null,
                            booking.getProperty() != null ? booking.getProperty().getLocation() : null,
                            booking.getProperty() != null ? booking.getProperty().getImageUrl() : null,
                            booking.getCheckInDate(),
                            booking.getCheckOutDate(),
                            booking.getGuests(),
                            booking.getNights(),
                            booking.getTotalAmount(),
                            booking.getBookingStatus(),
                            payment != null ? payment.getPaymentStatus() : null,
                            payment != null ? payment.getRazorpayOrderId() : null,
                            payment != null ? payment.getRazorpayPaymentId() : null,
                            booking.getCreatedAt()
                    );
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public BookingDetailsResponse getUserBookingDetails(Long authenticatedUserId, Long bookingId) {
        if (authenticatedUserId == null) {
            throw new PaymentException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        if (bookingId == null) {
            throw new PaymentException(HttpStatus.BAD_REQUEST, "Booking ID is required.");
        }

        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new PaymentException(HttpStatus.NOT_FOUND, "Booking not found."));

        if (booking.getUser() == null || !booking.getUser().getId().equals(authenticatedUserId)) {
            throw new PaymentException(HttpStatus.FORBIDDEN, "You are not authorized to access this booking.");
        }

        Property property = booking.getProperty();
        User customer = booking.getUser();
        Payment payment = paymentRepository.findByBookingId(booking.getId()).orElse(null);

        return new BookingDetailsResponse(
                booking.getId(),
                booking.getBookingStatus(),
                booking.getCreatedAt(),
                booking.getCheckInDate(),
                booking.getCheckOutDate(),
                booking.getNights(),
                booking.getGuests(),
                booking.getTotalAmount(),
                property != null ? property.getId() : null,
                property != null ? property.getTitle() : null,
                property != null ? property.getLocation() : null,
                property != null ? property.getDescription() : null,
                property != null ? property.getImageUrl() : null,
                property != null ? property.getPricePerNight() : null,
                property != null ? property.getGuestCapacity() : null,
                customer.getName(),
                customer.getEmail(),
                payment != null ? payment.getPaymentStatus() : null,
                payment != null ? payment.getAmount() : booking.getTotalAmount(),
                payment != null ? payment.getRazorpayOrderId() : null,
                payment != null ? payment.getRazorpayPaymentId() : null,
                payment != null ? payment.getCreatedAt() : booking.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public byte[] generateBookingReceiptPdf(Long authenticatedUserId, Long bookingId) {
        BookingDetailsResponse details = getUserBookingDetails(authenticatedUserId, bookingId);

        DateTimeFormatter dateFmt = DateTimeFormatter.ofPattern("dd MMM yyyy");
        DateTimeFormatter dateTimeFmt = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a");
        NumberFormat currencyFmt = NumberFormat.getNumberInstance(Locale.of("en", "IN"));
        currencyFmt.setMinimumFractionDigits(2);
        currencyFmt.setMaximumFractionDigits(2);

        Color brandCoral = new Color(255, 56, 92);
        Color darkText = new Color(34, 34, 34);
        Color mutedText = new Color(107, 114, 128);
        Color tableHeaderBg = new Color(249, 250, 251);
        Color borderColor = new Color(229, 231, 235);

        Font brandFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 22, brandCoral);
        Font subtitleFont = FontFactory.getFont(FontFactory.HELVETICA, 10, mutedText);
        Font sectionFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, darkText);
        Font labelFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, mutedText);
        Font valueFont = FontFactory.getFont(FontFactory.HELVETICA, 10, darkText);
        Font totalFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, darkText);

        try (ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 42, 42, 42, 42);
            PdfWriter.getInstance(document, output);
            document.open();

            Paragraph brand = new Paragraph("StayScape", brandFont);
            document.add(brand);

            Paragraph subtitle = new Paragraph(
                    "Official Booking & Payment Receipt  |  Booking #" + details.bookingId(),
                    subtitleFont
            );
            subtitle.setSpacingAfter(16f);
            document.add(subtitle);

            PdfPTable summaryTable = new PdfPTable(2);
            summaryTable.setWidthPercentage(100);
            summaryTable.setWidths(new float[]{1.1f, 1.9f});
            summaryTable.setSpacingAfter(16f);

            addReceiptSectionHeader(summaryTable, "Booking & Customer Summary", sectionFont, tableHeaderBg, borderColor);
            addReceiptRow(summaryTable, "Booking ID", "#" + details.bookingId(), labelFont, valueFont, borderColor);
            addReceiptRow(
                    summaryTable,
                    "Booking Date",
                    details.createdAt() != null ? details.createdAt().format(dateTimeFmt) : "-",
                    labelFont,
                    valueFont,
                    borderColor
            );
            addReceiptRow(summaryTable, "Booking Status", safeText(details.bookingStatus()), labelFont, valueFont, borderColor);
            addReceiptRow(summaryTable, "Customer Name", safeText(details.customerName()), labelFont, valueFont, borderColor);
            addReceiptRow(summaryTable, "Customer Email", safeText(details.customerEmail()), labelFont, valueFont, borderColor);
            document.add(summaryTable);

            PdfPTable stayTable = new PdfPTable(2);
            stayTable.setWidthPercentage(100);
            stayTable.setWidths(new float[]{1.1f, 1.9f});
            stayTable.setSpacingAfter(16f);

            addReceiptSectionHeader(stayTable, "Property & Stay Details", sectionFont, tableHeaderBg, borderColor);
            addReceiptRow(stayTable, "Property Name", safeText(details.propertyTitle()), labelFont, valueFont, borderColor);
            addReceiptRow(stayTable, "Location", safeText(details.propertyLocation()), labelFont, valueFont, borderColor);
            addReceiptRow(
                    stayTable,
                    "Nightly Rate",
                    details.pricePerNight() != null ? "INR " + currencyFmt.format(details.pricePerNight()) : "-",
                    labelFont,
                    valueFont,
                    borderColor
            );
            addReceiptRow(
                    stayTable,
                    "Check-in Date",
                    details.checkInDate() != null ? details.checkInDate().format(dateFmt) : "-",
                    labelFont,
                    valueFont,
                    borderColor
            );
            addReceiptRow(
                    stayTable,
                    "Check-out Date",
                    details.checkOutDate() != null ? details.checkOutDate().format(dateFmt) : "-",
                    labelFont,
                    valueFont,
                    borderColor
            );
            addReceiptRow(
                    stayTable,
                    "Number of Nights",
                    details.nights() != null ? details.nights() + " night(s)" : "-",
                    labelFont,
                    valueFont,
                    borderColor
            );
            addReceiptRow(
                    stayTable,
                    "Number of Guests",
                    details.guests() != null ? details.guests() + " guest(s)" : "-",
                    labelFont,
                    valueFont,
                    borderColor
            );
            document.add(stayTable);

            PdfPTable paymentTable = new PdfPTable(2);
            paymentTable.setWidthPercentage(100);
            paymentTable.setWidths(new float[]{1.1f, 1.9f});
            paymentTable.setSpacingAfter(20f);

            addReceiptSectionHeader(paymentTable, "Payment Details", sectionFont, tableHeaderBg, borderColor);
            addReceiptRow(paymentTable, "Payment Status", safeText(details.paymentStatus()), labelFont, valueFont, borderColor);
            addReceiptRow(
                    paymentTable,
                    "Payment Reference ID",
                    safeText(details.razorpayPaymentId()),
                    labelFont,
                    valueFont,
                    borderColor
            );
            addReceiptRow(
                    paymentTable,
                    "Razorpay Order ID",
                    safeText(details.razorpayOrderId()),
                    labelFont,
                    valueFont,
                    borderColor
            );
            addReceiptRow(
                    paymentTable,
                    "Total Amount Paid",
                    details.totalAmount() != null ? "INR " + currencyFmt.format(details.totalAmount()) : "-",
                    labelFont,
                    totalFont,
                    borderColor
            );
            document.add(paymentTable);

            Paragraph footer = new Paragraph(
                    "Thank you for booking with StayScape. This receipt was generated from your verified reservation record.",
                    subtitleFont
            );
            footer.setAlignment(Element.ALIGN_CENTER);
            document.add(footer);

            document.close();
            return output.toByteArray();
        } catch (PaymentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new PaymentException(HttpStatus.INTERNAL_SERVER_ERROR, "Unable to generate PDF receipt.");
        }
    }

    private void addReceiptSectionHeader(
            PdfPTable table,
            String title,
            Font titleFont,
            Color background,
            Color borderColor) {
        PdfPCell header = new PdfPCell(new Phrase(title, titleFont));
        header.setColspan(2);
        header.setBackgroundColor(background);
        header.setBorderColor(borderColor);
        header.setPadding(9f);
        table.addCell(header);
    }

    private void addReceiptRow(
            PdfPTable table,
            String label,
            String value,
            Font labelFont,
            Font valueFont,
            Color borderColor) {
        PdfPCell labelCell = new PdfPCell(new Phrase(label, labelFont));
        labelCell.setBorderColor(borderColor);
        labelCell.setPadding(8f);
        table.addCell(labelCell);

        PdfPCell valueCell = new PdfPCell(new Phrase(value, valueFont));
        valueCell.setBorderColor(borderColor);
        valueCell.setPadding(8f);
        table.addCell(valueCell);
    }

    private String safeText(String value) {
        return isBlank(value) ? "-" : value;
    }

    protected Order createRazorpayOrder(JSONObject orderRequest) throws RazorpayException {
        return razorpayClient.orders.create(orderRequest);
    }

    protected Order fetchRazorpayOrder(String orderId) throws RazorpayException {
        return razorpayClient.orders.fetch(orderId);
    }

    protected boolean verifyRazorpaySignature(String orderId, String paymentId, String signature) {
        if (isBlank(razorpayKeySecret)) {
            return false;
        }
        try {
            JSONObject options = new JSONObject();
            options.put("razorpay_order_id", orderId);
            options.put("razorpay_payment_id", paymentId);
            options.put("razorpay_signature", signature);
            return Utils.verifyPaymentSignature(options, razorpayKeySecret);
        } catch (RazorpayException ex) {
            return false;
        }
    }

    private VerifyPaymentResponse handleExistingPayment(
            Payment existingPayment,
            Long authenticatedUserId,
            String orderId,
            String paymentId) {
        Booking booking = existingPayment.getBooking();
        if (booking == null || booking.getUser() == null || !booking.getUser().getId().equals(authenticatedUserId)) {
            throw new PaymentException(HttpStatus.FORBIDDEN, "You are not authorized to access this booking.");
        }

        if (orderId.equals(existingPayment.getRazorpayOrderId())
                && paymentId.equals(existingPayment.getRazorpayPaymentId())) {
            return buildVerifyResponse(
                    true,
                    HttpStatus.OK.value(),
                    "Payment already verified. Booking is confirmed.",
                    booking,
                    existingPayment
            );
        }

        throw new PaymentException(
                HttpStatus.CONFLICT,
                "A booking already exists for this Razorpay order or payment."
        );
    }

    private PendingBookingIntent resolvePendingIntent(HttpSession session, String orderId) {
        Map<String, PendingBookingIntent> pendingMap = getPendingMap(session, false);
        if (pendingMap != null && pendingMap.containsKey(orderId)) {
            return pendingMap.get(orderId);
        }

        // Fallback: retrieve server-written notes directly from Razorpay order
        try {
            Order order = fetchRazorpayOrder(orderId);
            Object notesObj = order.get("notes");
            if (!(notesObj instanceof JSONObject notes)) {
                throw new PaymentException(
                        HttpStatus.BAD_REQUEST,
                        "Booking details for this Razorpay order could not be found."
                );
            }

            Long userId = Long.parseLong(notes.getString("userId"));
            Long propertyId = Long.parseLong(notes.getString("propertyId"));
            LocalDate checkInDate = LocalDate.parse(notes.getString("checkInDate"));
            LocalDate checkOutDate = LocalDate.parse(notes.getString("checkOutDate"));
            Integer guests = Integer.parseInt(notes.getString("guests"));
            int nights = (int) ChronoUnit.DAYS.between(checkInDate, checkOutDate);
            Double totalAmount = notes.has("totalAmount")
                    ? Double.parseDouble(notes.getString("totalAmount"))
                    : null;

            return new PendingBookingIntent(
                    userId,
                    propertyId,
                    checkInDate,
                    checkOutDate,
                    guests,
                    nights,
                    totalAmount,
                    LocalDateTime.now()
            );
        } catch (PaymentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new PaymentException(
                    HttpStatus.BAD_REQUEST,
                    "Unable to retrieve server-side booking details for this order."
            );
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, PendingBookingIntent> getPendingMap(HttpSession session, boolean createIfMissing) {
        if (session == null) {
            return null;
        }
        Object existing = session.getAttribute(SESSION_PENDING_ORDERS_KEY);
        if (existing instanceof Map<?, ?> map) {
            return (Map<String, PendingBookingIntent>) map;
        }
        if (!createIfMissing) {
            return null;
        }
        Map<String, PendingBookingIntent> created = new ConcurrentHashMap<>();
        session.setAttribute(SESSION_PENDING_ORDERS_KEY, created);
        return created;
    }

    private void storePendingIntent(HttpSession session, String orderId, PendingBookingIntent intent) {
        Map<String, PendingBookingIntent> map = getPendingMap(session, true);
        if (map != null) {
            map.put(orderId, intent);
        }
    }

    private void removePendingIntent(HttpSession session, String orderId) {
        Map<String, PendingBookingIntent> map = getPendingMap(session, false);
        if (map != null) {
            map.remove(orderId);
        }
    }

    private VerifyPaymentResponse buildVerifyResponse(
            boolean verified,
            int httpStatus,
            String message,
            Booking booking,
            Payment payment) {
        return new VerifyPaymentResponse(
                verified,
                httpStatus,
                message,
                booking.getId(),
                booking.getUser() != null ? booking.getUser().getId() : null,
                booking.getProperty() != null ? booking.getProperty().getId() : null,
                booking.getProperty() != null ? booking.getProperty().getTitle() : null,
                booking.getBookingStatus(),
                payment.getPaymentStatus(),
                payment.getRazorpayOrderId(),
                payment.getRazorpayPaymentId(),
                booking.getTotalAmount(),
                booking.getCheckInDate(),
                booking.getCheckOutDate(),
                booking.getNights(),
                booking.getGuests(),
                booking.getCreatedAt()
        );
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    public record PendingBookingIntent(
            Long userId,
            Long propertyId,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            Integer guests,
            Integer nights,
            Double totalAmount,
            LocalDateTime createdAt
    ) implements Serializable {}

    public record CreateOrderRequest(
            Long propertyId,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            Integer guests
    ) {}

    public record CreateOrderResponse(
            String orderId,
            long amount,
            Double amountInInr,
            String currency,
            String key,
            Integer nights,
            Integer guests,
            Double pricePerNight,
            String propertyTitle,
            String customerName,
            String customerEmail,
            LocalDate checkInDate,
            LocalDate checkOutDate
    ) {}

    public record VerifyPaymentRequest(
            String razorpayOrderId,
            String razorpayPaymentId,
            String razorpaySignature
    ) {}

    public record VerifyPaymentResponse(
            boolean verified,
            int httpStatus,
            String message,
            Long bookingId,
            Long userId,
            Long propertyId,
            String propertyTitle,
            String bookingStatus,
            String paymentStatus,
            String razorpayOrderId,
            String razorpayPaymentId,
            Double totalAmount,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            Integer nights,
            Integer guests,
            LocalDateTime createdAt
    ) {}

    public record BookedRangeResponse(
            LocalDate checkInDate,
            LocalDate checkOutDate,
            String bookingStatus
    ) {}

    public record UserBookingResponse(
            Long bookingId,
            Long propertyId,
            String propertyTitle,
            String propertyLocation,
            String propertyImageUrl,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            Integer guests,
            Integer nights,
            Double totalAmount,
            String bookingStatus,
            String paymentStatus,
            String razorpayOrderId,
            String razorpayPaymentId,
            LocalDateTime createdAt
    ) {}

    public record BookingDetailsResponse(
            Long bookingId,
            String bookingStatus,
            LocalDateTime createdAt,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            Integer nights,
            Integer guests,
            Double totalAmount,
            Long propertyId,
            String propertyTitle,
            String propertyLocation,
            String propertyDescription,
            String propertyImageUrl,
            Double pricePerNight,
            Integer guestCapacity,
            String customerName,
            String customerEmail,
            String paymentStatus,
            Double paymentAmount,
            String razorpayOrderId,
            String razorpayPaymentId,
            LocalDateTime paymentCreatedAt
    ) {}

    public static class PaymentException extends RuntimeException {
        private final HttpStatus status;

        public PaymentException(HttpStatus status, String message) {
            super(message);
            this.status = status;
        }

        public HttpStatus getStatus() {
            return status;
        }
    }
}
