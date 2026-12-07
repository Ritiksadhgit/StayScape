package service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import com.razorpay.Order;
import com.razorpay.RazorpayClient;
import entity.Booking;
import entity.Payment;
import entity.Property;
import entity.Role;
import entity.User;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONException;
import org.json.JSONObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.util.ReflectionTestUtils;
import repository.BookingRepository;
import repository.PaymentRepository;
import repository.PropertyRepository;
import repository.UserRepository;
import service.PaymentService.BookingDetailsResponse;
import service.PaymentService.CreateOrderRequest;
import service.PaymentService.CreateOrderResponse;
import service.PaymentService.PaymentException;
import service.PaymentService.VerifyPaymentRequest;
import service.PaymentService.VerifyPaymentResponse;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    private static final String TEST_KEY_ID = "rzp_test_unit123";
    private static final String TEST_KEY_SECRET = "test_secret_key_for_hmac_12345";

    @Mock
    private RazorpayClient razorpayClient;

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private PaymentRepository paymentRepository;

    @Mock
    private PropertyRepository propertyRepository;

    @Mock
    private UserRepository userRepository;

    private TestablePaymentService paymentService;
    private MockHttpSession session;
    private User user;
    private User otherUser;
    private Property property;

    static class TestablePaymentService extends PaymentService {
        private JSONObject lastOrderRequest;
        private String nextOrderId = "order_test_001";

        TestablePaymentService(
                RazorpayClient razorpayClient,
                BookingRepository bookingRepository,
                PaymentRepository paymentRepository,
                PropertyRepository propertyRepository,
                UserRepository userRepository) {
            super(razorpayClient, bookingRepository, paymentRepository, propertyRepository, userRepository);
        }

        @Override
        protected Order createRazorpayOrder(JSONObject orderRequest) {
            this.lastOrderRequest = orderRequest;
            try {
                return new Order(new JSONObject().put("id", nextOrderId));
            } catch (JSONException ex) {
                throw new RuntimeException(ex);
            }
        }
    }

    @BeforeEach
    void setUp() {
        paymentService = new TestablePaymentService(
                razorpayClient,
                bookingRepository,
                paymentRepository,
                propertyRepository,
                userRepository
        );
        ReflectionTestUtils.setField(paymentService, "razorpayKeyId", TEST_KEY_ID);
        ReflectionTestUtils.setField(paymentService, "razorpayKeySecret", TEST_KEY_SECRET);

        session = new MockHttpSession();

        user = new User();
        user.setId(10L);
        user.setName("Ritik Sadh");
        user.setEmail("ritik@example.com");
        user.setRole(Role.GUEST);

        otherUser = new User();
        otherUser.setId(20L);
        otherUser.setName("Other Guest");
        otherUser.setEmail("other@example.com");
        otherUser.setRole(Role.GUEST);

        property = new Property();
        property.setId(5L);
        property.setTitle("Beachfront Villa");
        property.setLocation("Goa, India");
        property.setPricePerNight(3500.0);
        property.setGuestCapacity(4);

        lenient().when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> {
            Booking b = invocation.getArgument(0);
            if (b.getId() == null) {
                b.setId(99L);
            }
            return b;
        });
        lenient().when(paymentRepository.save(any(Payment.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createOrder_calculatesAmountServerSideWithoutPersistingBookingBeforeVerification() throws Exception {
        LocalDate checkIn = LocalDate.now().plusDays(5);
        LocalDate checkOut = LocalDate.now().plusDays(8); // 3 nights -> 10500.00 INR

        when(userRepository.findById(10L)).thenReturn(Optional.of(user));
        when(propertyRepository.findById(5L)).thenReturn(Optional.of(property));
        when(bookingRepository.findOverlappingConfirmedBookings(5L, checkIn, checkOut))
                .thenReturn(List.of());

        CreateOrderResponse response = paymentService.createOrder(
                10L,
                new CreateOrderRequest(5L, checkIn, checkOut, 2),
                session
        );

        assertThat(response.orderId()).isEqualTo("order_test_001");
        assertThat(response.amount()).isEqualTo(1050000L);
        assertThat(response.amountInInr()).isEqualTo(10500.0);
        assertThat(response.currency()).isEqualTo("INR");
        assertThat(response.key()).isEqualTo(TEST_KEY_ID);
        assertThat(response.nights()).isEqualTo(3);
        assertThat(response.guests()).isEqualTo(2);

        assertThat(paymentService.lastOrderRequest.getLong("amount")).isEqualTo(1050000L);
        assertThat(paymentService.lastOrderRequest.getString("currency")).isEqualTo("INR");

        // Booking and Payment must NOT be persisted until payment verification succeeds
        verify(bookingRepository, never()).save(any());
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void createOrder_rejectsOverlappingConfirmedBooking() {
        LocalDate checkIn = LocalDate.now().plusDays(2);
        LocalDate checkOut = LocalDate.now().plusDays(4);

        Booking existingConfirmed = new Booking();
        existingConfirmed.setId(50L);
        existingConfirmed.setBookingStatus("CONFIRMED");
        existingConfirmed.setUser(otherUser);

        when(userRepository.findById(10L)).thenReturn(Optional.of(user));
        when(propertyRepository.findById(5L)).thenReturn(Optional.of(property));
        when(bookingRepository.findOverlappingConfirmedBookings(5L, checkIn, checkOut))
                .thenReturn(List.of(existingConfirmed));

        assertThatThrownBy(() -> paymentService.createOrder(
                10L,
                new CreateOrderRequest(5L, checkIn, checkOut, 2),
                session
        ))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(bookingRepository, never()).save(any());
    }

    @Test
    void createOrder_rejectsExceedingGuestCapacityAndInvalidDates() {
        LocalDate checkIn = LocalDate.now().plusDays(2);
        LocalDate checkOut = LocalDate.now().plusDays(4);

        when(userRepository.findById(10L)).thenReturn(Optional.of(user));
        when(propertyRepository.findById(5L)).thenReturn(Optional.of(property));

        assertThatThrownBy(() -> paymentService.createOrder(10L, new CreateOrderRequest(5L, checkIn, checkOut, 6), session))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        assertThatThrownBy(() -> paymentService.createOrder(
                10L,
                new CreateOrderRequest(5L, LocalDate.now().minusDays(1), checkOut, 2),
                session
        ))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        assertThatThrownBy(() -> paymentService.createOrder(10L, new CreateOrderRequest(5L, checkOut, checkIn, 2), session))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void verifyPayment_validRazorpaySignature_persistsConfirmedBookingAndSuccessPayment() throws Exception {
        LocalDate checkIn = LocalDate.now().plusDays(5);
        LocalDate checkOut = LocalDate.now().plusDays(7); // 2 nights -> 7000.0

        when(userRepository.findById(10L)).thenReturn(Optional.of(user));
        when(propertyRepository.findById(5L)).thenReturn(Optional.of(property));
        when(bookingRepository.findOverlappingConfirmedBookings(5L, checkIn, checkOut)).thenReturn(List.of());

        paymentService.createOrder(10L, new CreateOrderRequest(5L, checkIn, checkOut, 2), session);

        String orderId = "order_test_001";
        String paymentId = "pay_test_999";
        String validSignature = computeHmacSha256(orderId + "|" + paymentId, TEST_KEY_SECRET);

        when(paymentRepository.findByRazorpayPaymentId(paymentId)).thenReturn(Optional.empty());
        when(paymentRepository.findByRazorpayOrderId(orderId)).thenReturn(Optional.empty());
        when(propertyRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(property));

        VerifyPaymentResponse response = paymentService.verifyPayment(
                10L,
                new VerifyPaymentRequest(orderId, paymentId, validSignature),
                session
        );

        assertThat(response.verified()).isTrue();
        assertThat(response.httpStatus()).isEqualTo(200);
        assertThat(response.bookingId()).isEqualTo(99L);
        assertThat(response.userId()).isEqualTo(10L);
        assertThat(response.propertyId()).isEqualTo(5L);
        assertThat(response.guests()).isEqualTo(2);
        assertThat(response.nights()).isEqualTo(2);
        assertThat(response.totalAmount()).isEqualTo(7000.0);
        assertThat(response.bookingStatus()).isEqualTo("CONFIRMED");
        assertThat(response.paymentStatus()).isEqualTo("SUCCESS");
        assertThat(response.razorpayOrderId()).isEqualTo(orderId);
        assertThat(response.razorpayPaymentId()).isEqualTo(paymentId);
        assertThat(response.createdAt()).isNotNull();

        ArgumentCaptor<Booking> bookingCaptor = ArgumentCaptor.forClass(Booking.class);
        verify(bookingRepository).save(bookingCaptor.capture());
        assertThat(bookingCaptor.getValue().getUser().getId()).isEqualTo(10L);
        assertThat(bookingCaptor.getValue().getProperty().getId()).isEqualTo(5L);
        assertThat(bookingCaptor.getValue().getGuests()).isEqualTo(2);
        assertThat(bookingCaptor.getValue().getTotalAmount()).isEqualTo(7000.0);
        assertThat(bookingCaptor.getValue().getBookingStatus()).isEqualTo("CONFIRMED");
        assertThat(bookingCaptor.getValue().getCreatedAt()).isNotNull();

        ArgumentCaptor<Payment> paymentCaptor = ArgumentCaptor.forClass(Payment.class);
        verify(paymentRepository).save(paymentCaptor.capture());
        assertThat(paymentCaptor.getValue().getRazorpayOrderId()).isEqualTo(orderId);
        assertThat(paymentCaptor.getValue().getRazorpayPaymentId()).isEqualTo(paymentId);
        assertThat(paymentCaptor.getValue().getRazorpaySignature()).isEqualTo(validSignature);
        assertThat(paymentCaptor.getValue().getPaymentStatus()).isEqualTo("SUCCESS");
    }

    @Test
    void verifyPayment_invalidSignature_doesNotPersistBookingOrPayment() {
        String orderId = "order_test_001";
        String paymentId = "pay_test_999";

        when(paymentRepository.findByRazorpayPaymentId(paymentId)).thenReturn(Optional.empty());
        when(paymentRepository.findByRazorpayOrderId(orderId)).thenReturn(Optional.empty());

        VerifyPaymentResponse response = paymentService.verifyPayment(
                10L,
                new VerifyPaymentRequest(orderId, paymentId, "tampered_signature"),
                session
        );

        assertThat(response.verified()).isFalse();
        assertThat(response.httpStatus()).isEqualTo(400);
        assertThat(response.bookingStatus()).isEqualTo("NOT_SAVED");
        assertThat(response.paymentStatus()).isEqualTo("FAILED");
        verify(bookingRepository, never()).save(any());
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void verifyPayment_duplicatePaymentId_returnsExistingConfirmedBookingWithoutSavingDuplicate() {
        String orderId = "order_test_001";
        String paymentId = "pay_test_999";

        Booking existingBooking = new Booking();
        existingBooking.setId(99L);
        existingBooking.setUser(user);
        existingBooking.setProperty(property);
        existingBooking.setCheckInDate(LocalDate.now().plusDays(5));
        existingBooking.setCheckOutDate(LocalDate.now().plusDays(7));
        existingBooking.setGuests(2);
        existingBooking.setNights(2);
        existingBooking.setTotalAmount(7000.0);
        existingBooking.setBookingStatus("CONFIRMED");

        Payment existingPayment = new Payment();
        existingPayment.setBooking(existingBooking);
        existingPayment.setRazorpayOrderId(orderId);
        existingPayment.setRazorpayPaymentId(paymentId);
        existingPayment.setPaymentStatus("SUCCESS");

        when(paymentRepository.findByRazorpayPaymentId(paymentId)).thenReturn(Optional.of(existingPayment));

        VerifyPaymentResponse response = paymentService.verifyPayment(
                10L,
                new VerifyPaymentRequest(orderId, paymentId, "any_sig"),
                session
        );

        assertThat(response.verified()).isTrue();
        assertThat(response.bookingId()).isEqualTo(99L);
        verify(bookingRepository, never()).save(any());
        verify(paymentRepository, never()).save(any());
    }

    @Test
    void verifyPayment_forAnotherUsersExistingPayment_throwsForbidden() {
        Booking booking = new Booking();
        booking.setId(99L);
        booking.setUser(otherUser);
        booking.setProperty(property);

        Payment payment = new Payment();
        payment.setBooking(booking);
        payment.setRazorpayOrderId("order_other");
        payment.setRazorpayPaymentId("pay_other");
        payment.setPaymentStatus("SUCCESS");

        when(paymentRepository.findByRazorpayPaymentId("pay_other")).thenReturn(Optional.of(payment));

        assertThatThrownBy(() -> paymentService.verifyPayment(
                10L,
                new VerifyPaymentRequest("order_other", "pay_other", "sig_1"),
                session
        ))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void getUserBookingDetails_enforcesOwnershipAndReturnsDatabaseDetails() {
        Booking booking = new Booking();
        booking.setId(99L);
        booking.setUser(user);
        booking.setProperty(property);
        booking.setCheckInDate(LocalDate.of(2026, 12, 10));
        booking.setCheckOutDate(LocalDate.of(2026, 12, 12));
        booking.setGuests(2);
        booking.setNights(2);
        booking.setTotalAmount(7000.0);
        booking.setBookingStatus("CONFIRMED");
        booking.setCreatedAt(LocalDateTime.of(2026, 12, 2, 15, 0));

        Payment payment = new Payment();
        payment.setBooking(booking);
        payment.setRazorpayOrderId("order_123");
        payment.setRazorpayPaymentId("pay_456");
        payment.setPaymentStatus("SUCCESS");
        payment.setAmount(7000.0);

        when(bookingRepository.findById(99L)).thenReturn(Optional.of(booking));
        when(paymentRepository.findByBookingId(99L)).thenReturn(Optional.of(payment));

        BookingDetailsResponse details = paymentService.getUserBookingDetails(10L, 99L);
        assertThat(details.bookingId()).isEqualTo(99L);
        assertThat(details.propertyTitle()).isEqualTo("Beachfront Villa");
        assertThat(details.customerEmail()).isEqualTo("ritik@example.com");
        assertThat(details.razorpayPaymentId()).isEqualTo("pay_456");

        // Another user must be blocked with 403 Forbidden
        assertThatThrownBy(() -> paymentService.getUserBookingDetails(20L, 99L))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void generateBookingReceiptPdf_rendersActualBookingAndPaymentDetails() throws Exception {
        Booking booking = new Booking();
        booking.setId(99L);
        booking.setUser(user);
        booking.setProperty(property);
        booking.setCheckInDate(LocalDate.of(2026, 12, 10));
        booking.setCheckOutDate(LocalDate.of(2026, 12, 12));
        booking.setGuests(2);
        booking.setNights(2);
        booking.setTotalAmount(7000.0);
        booking.setBookingStatus("CONFIRMED");
        booking.setCreatedAt(LocalDateTime.of(2026, 12, 2, 15, 0));

        Payment payment = new Payment();
        payment.setBooking(booking);
        payment.setRazorpayOrderId("order_receipt_1");
        payment.setRazorpayPaymentId("pay_receipt_2");
        payment.setPaymentStatus("SUCCESS");
        payment.setAmount(7000.0);

        when(bookingRepository.findById(99L)).thenReturn(Optional.of(booking));
        when(paymentRepository.findByBookingId(99L)).thenReturn(Optional.of(payment));

        byte[] pdfBytes = paymentService.generateBookingReceiptPdf(10L, 99L);
        assertThat(pdfBytes).isNotEmpty();
        assertThat(new String(pdfBytes, 0, 4, StandardCharsets.US_ASCII)).isEqualTo("%PDF");

        try (PdfReader reader = new PdfReader(pdfBytes)) {
            PdfTextExtractor extractor = new PdfTextExtractor(reader);
            String text = extractor.getTextFromPage(1);
            assertThat(text).contains("StayScape");
            assertThat(text).contains("#99");
            assertThat(text).contains("Ritik Sadh");
            assertThat(text).contains("ritik@example.com");
            assertThat(text).contains("Beachfront Villa");
            assertThat(text).contains("Goa, India");
            assertThat(text).contains("pay_receipt_2");
            assertThat(text).contains("order_receipt_1");
            assertThat(text).contains("7,000.00");
        }
    }

    private static String computeHmacSha256(String data, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        StringBuilder hex = new StringBuilder(raw.length * 2);
        for (byte b : raw) {
            hex.append(String.format("%02x", b));
        }
        return hex.toString();
    }
}
