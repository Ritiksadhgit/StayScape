package service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.airbnb.airbnb_backend.AirbnbBackendApplication;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import entity.Booking;
import entity.Payment;
import entity.Property;
import entity.User;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;
import repository.BookingRepository;
import repository.PaymentRepository;
import repository.PropertyRepository;
import repository.UserRepository;
import service.PaymentService.BookingDetailsResponse;
import service.PaymentService.PaymentException;
import service.PaymentService.PendingBookingIntent;
import service.PaymentService.UserBookingResponse;
import service.PaymentService.VerifyPaymentRequest;
import service.PaymentService.VerifyPaymentResponse;

@SpringBootTest(classes = AirbnbBackendApplication.class)
@TestPropertySource(properties = {
        "razorpay.key.id=rzp_test_integration",
        "razorpay.key.secret=integration_secret_12345"
})
@Transactional
class BookingPersistenceIntegrationTest {

    private static final String TEST_SECRET = "integration_secret_12345";

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private PaymentRepository paymentRepository;

    @Autowired
    private PropertyRepository propertyRepository;

    @Autowired
    private UserRepository userRepository;

    @Test
    void verifyPayment_persistsBookingAndPaymentInMySqlAndPreventsDuplicates() throws Exception {
        List<User> users = userRepository.findAll();
        List<Property> properties = propertyRepository.findAll();
        assertThat(users).isNotEmpty();
        assertThat(properties).isNotEmpty();

        User user = users.getFirst();
        Property property = properties.getFirst();

        LocalDate checkIn = LocalDate.now().plusDays(30);
        LocalDate checkOut = checkIn.plusDays(2);
        String orderId = "order_mysql_test_" + System.nanoTime();
        String paymentId = "pay_mysql_test_" + System.nanoTime();
        String signature = computeHmacSha256(orderId + "|" + paymentId, TEST_SECRET);

        MockHttpSession session = new MockHttpSession();
        java.util.Map<String, PendingBookingIntent> pendingMap = new java.util.concurrent.ConcurrentHashMap<>();
        pendingMap.put(orderId, new PendingBookingIntent(
                user.getId(),
                property.getId(),
                checkIn,
                checkOut,
                2,
                2,
                property.getPricePerNight() * 2,
                LocalDateTime.now()
        ));
        session.setAttribute("pendingBookingOrders", pendingMap);

        VerifyPaymentResponse firstResult = paymentService.verifyPayment(
                user.getId(),
                new VerifyPaymentRequest(orderId, paymentId, signature),
                session
        );

        assertThat(firstResult.verified()).isTrue();
        assertThat(firstResult.bookingId()).isNotNull();
        assertThat(firstResult.bookingStatus()).isEqualTo("CONFIRMED");
        assertThat(firstResult.paymentStatus()).isEqualTo("SUCCESS");

        Booking persistedBooking = bookingRepository.findById(firstResult.bookingId()).orElseThrow();
        assertThat(persistedBooking.getUser().getId()).isEqualTo(user.getId());
        assertThat(persistedBooking.getProperty().getId()).isEqualTo(property.getId());
        assertThat(persistedBooking.getCheckInDate()).isEqualTo(checkIn);
        assertThat(persistedBooking.getCheckOutDate()).isEqualTo(checkOut);
        assertThat(persistedBooking.getGuests()).isEqualTo(2);
        assertThat(persistedBooking.getNights()).isEqualTo(2);
        assertThat(persistedBooking.getTotalAmount()).isEqualTo(property.getPricePerNight() * 2);
        assertThat(persistedBooking.getBookingStatus()).isEqualTo("CONFIRMED");
        assertThat(persistedBooking.getCreatedAt()).isNotNull();

        Payment persistedPayment = paymentRepository.findByRazorpayPaymentId(paymentId).orElseThrow();
        assertThat(persistedPayment.getRazorpayOrderId()).isEqualTo(orderId);
        assertThat(persistedPayment.getRazorpayPaymentId()).isEqualTo(paymentId);
        assertThat(persistedPayment.getPaymentStatus()).isEqualTo("SUCCESS");
        assertThat(persistedPayment.getBooking().getId()).isEqualTo(persistedBooking.getId());

        // Calling verify again (e.g. page refresh/retry) must NOT create a duplicate booking
        VerifyPaymentResponse duplicateCallResult = paymentService.verifyPayment(
                user.getId(),
                new VerifyPaymentRequest(orderId, paymentId, signature),
                session
        );
        assertThat(duplicateCallResult.verified()).isTrue();
        assertThat(duplicateCallResult.bookingId()).isEqualTo(persistedBooking.getId());

        // Database unique constraint on razorpay_payment_id must reject duplicate inserts even for a new booking
        Booking secondBooking = new Booking();
        secondBooking.setUser(user);
        secondBooking.setProperty(property);
        secondBooking.setCheckInDate(checkIn.plusDays(10));
        secondBooking.setCheckOutDate(checkOut.plusDays(10));
        secondBooking.setGuests(2);
        secondBooking.setNights(2);
        secondBooking.setTotalAmount(persistedBooking.getTotalAmount());
        secondBooking.setBookingStatus("CONFIRMED");
        secondBooking.setCreatedAt(LocalDateTime.now());
        Booking savedSecondBooking = bookingRepository.saveAndFlush(secondBooking);

        Payment duplicatePayment = new Payment();
        duplicatePayment.setBooking(savedSecondBooking);
        duplicatePayment.setRazorpayOrderId("order_other_" + System.nanoTime());
        duplicatePayment.setRazorpayPaymentId(paymentId);
        duplicatePayment.setRazorpaySignature(signature);
        duplicatePayment.setPaymentStatus("SUCCESS");
        duplicatePayment.setAmount(persistedBooking.getTotalAmount());
        duplicatePayment.setCreatedAt(LocalDateTime.now());
        duplicatePayment.setUpdatedAt(LocalDateTime.now());

        assertThatThrownBy(() -> paymentRepository.saveAndFlush(duplicatePayment))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void bookingRetrievalAndPdfReceipt_matchMySqlRecordAndBlockOtherUsers() throws Exception {
        List<Booking> existingBookings = bookingRepository.findAll();
        assertThat(existingBookings).isNotEmpty();

        Booking realBooking = existingBookings.getFirst();
        Long ownerId = realBooking.getUser().getId();
        Long otherUserId = userRepository.findAll().stream()
                .map(User::getId)
                .filter(id -> !id.equals(ownerId))
                .findFirst()
                .orElse(ownerId + 999L);

        List<UserBookingResponse> ownerBookings = paymentService.getUserBookings(ownerId);
        assertThat(ownerBookings).anySatisfy(item -> {
            assertThat(item.bookingId()).isEqualTo(realBooking.getId());
            assertThat(item.propertyImageUrl()).isNotBlank();
            assertThat(item.totalAmount()).isEqualTo(realBooking.getTotalAmount());
        });

        BookingDetailsResponse details = paymentService.getUserBookingDetails(ownerId, realBooking.getId());
        assertThat(details.bookingId()).isEqualTo(realBooking.getId());
        assertThat(details.customerEmail()).isEqualTo(realBooking.getUser().getEmail());
        assertThat(details.propertyTitle()).isEqualTo(realBooking.getProperty().getTitle());

        // Cross-user access must be rejected
        assertThatThrownBy(() -> paymentService.getUserBookingDetails(otherUserId, realBooking.getId()))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        assertThatThrownBy(() -> paymentService.generateBookingReceiptPdf(otherUserId, realBooking.getId()))
                .isInstanceOf(PaymentException.class)
                .satisfies(ex -> assertThat(((PaymentException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        // Verify generated PDF matches MySQL record
        byte[] pdfBytes = paymentService.generateBookingReceiptPdf(ownerId, realBooking.getId());
        try (PdfReader reader = new PdfReader(pdfBytes)) {
            String pdfText = new PdfTextExtractor(reader).getTextFromPage(1);
            assertThat(pdfText).contains("StayScape");
            assertThat(pdfText).contains("#" + realBooking.getId());
            assertThat(pdfText).contains(realBooking.getUser().getName());
            assertThat(pdfText).contains(realBooking.getUser().getEmail());
            assertThat(pdfText).contains(realBooking.getProperty().getTitle());
            if (details.razorpayPaymentId() != null) {
                assertThat(pdfText).contains(details.razorpayPaymentId());
            }
            if (details.razorpayOrderId() != null) {
                assertThat(pdfText).contains(details.razorpayOrderId());
            }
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
