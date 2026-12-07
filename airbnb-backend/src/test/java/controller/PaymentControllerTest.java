package controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import entity.Role;
import entity.User;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import service.PaymentService;
import service.PaymentService.BookedRangeResponse;
import service.PaymentService.BookingDetailsResponse;
import service.PaymentService.CreateOrderResponse;
import service.PaymentService.PaymentException;
import service.PaymentService.UserBookingResponse;
import service.PaymentService.VerifyPaymentResponse;

@ExtendWith(MockitoExtension.class)
class PaymentControllerTest {

    @Mock
    private PaymentService paymentService;

    private MockMvc mockMvc;
    private MockHttpSession authenticatedSession;

    @BeforeEach
    void setUp() {
        PaymentController controller = new PaymentController(paymentService);
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();

        User user = new User();
        user.setId(10L);
        user.setName("Ritik Sadh");
        user.setEmail("ritik@example.com");
        user.setRole(Role.GUEST);

        authenticatedSession = new MockHttpSession();
        authenticatedSession.setAttribute("authenticatedUser", user);
    }

    @Test
    void createOrder_requiresAuthenticatedSession() throws Exception {
        mockMvc.perform(post("/api/payment/create-order")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"propertyId\":1,\"checkInDate\":\"2026-12-10\",\"checkOutDate\":\"2026-12-12\",\"guests\":2}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").exists());
    }

    @Test
    void createOrder_withAuthenticatedSession_returnsOrderDetails() throws Exception {
        CreateOrderResponse response = new CreateOrderResponse(
                "order_abc",
                500000L,
                5000.0,
                "INR",
                "rzp_test_abc",
                2,
                2,
                2500.0,
                "Goa Villa",
                "Ritik Sadh",
                "ritik@example.com",
                LocalDate.of(2026, 12, 10),
                LocalDate.of(2026, 12, 12)
        );
        when(paymentService.createOrder(eq(10L), any(), any())).thenReturn(response);

        mockMvc.perform(post("/api/payment/create-order")
                        .session(authenticatedSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"propertyId\":1,\"checkInDate\":\"2026-12-10\",\"checkOutDate\":\"2026-12-12\",\"guests\":2}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderId").value("order_abc"))
                .andExpect(jsonPath("$.amount").value(500000))
                .andExpect(jsonPath("$.key").value("rzp_test_abc"));
    }

    @Test
    void verifyPayment_requiresAuthenticatedSession() throws Exception {
        mockMvc.perform(post("/api/payment/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"razorpayOrderId\":\"order_1\",\"razorpayPaymentId\":\"pay_1\",\"razorpaySignature\":\"sig_1\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.verified").value(false));
    }

    @Test
    void verifyPayment_validSignature_returnsConfirmedBookingDetails() throws Exception {
        VerifyPaymentResponse response = new VerifyPaymentResponse(
                true,
                200,
                "Payment verified and booking confirmed!",
                42L,
                10L,
                1L,
                "Goa Villa",
                "CONFIRMED",
                "SUCCESS",
                "order_abc",
                "pay_ok",
                5000.0,
                LocalDate.of(2026, 12, 10),
                LocalDate.of(2026, 12, 12),
                2,
                2,
                LocalDateTime.of(2026, 12, 2, 14, 20)
        );
        when(paymentService.verifyPayment(eq(10L), any(), any())).thenReturn(response);

        mockMvc.perform(post("/api/payment/verify")
                        .session(authenticatedSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"razorpayOrderId\":\"order_abc\",\"razorpayPaymentId\":\"pay_ok\",\"razorpaySignature\":\"valid_sig\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verified").value(true))
                .andExpect(jsonPath("$.bookingId").value(42))
                .andExpect(jsonPath("$.bookingStatus").value("CONFIRMED"))
                .andExpect(jsonPath("$.paymentStatus").value("SUCCESS"));
    }

    @Test
    void verifyPayment_invalidSignature_returns400() throws Exception {
        VerifyPaymentResponse response = new VerifyPaymentResponse(
                false,
                400,
                "Payment signature verification failed. Booking was not saved.",
                null,
                10L,
                null,
                null,
                "NOT_SAVED",
                "FAILED",
                "order_abc",
                "pay_bad",
                null,
                null,
                null,
                null,
                null,
                null
        );
        when(paymentService.verifyPayment(eq(10L), any(), any())).thenReturn(response);

        mockMvc.perform(post("/api/payment/verify")
                        .session(authenticatedSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"razorpayOrderId\":\"order_abc\",\"razorpayPaymentId\":\"pay_bad\",\"razorpaySignature\":\"bad\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.verified").value(false))
                .andExpect(jsonPath("$.bookingStatus").value("NOT_SAVED"))
                .andExpect(jsonPath("$.paymentStatus").value("FAILED"));
    }

    @Test
    void availability_returnsBookedRanges() throws Exception {
        when(paymentService.getPropertyAvailability(1L)).thenReturn(List.of(
                new BookedRangeResponse(LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 12), "CONFIRMED")
        ));

        mockMvc.perform(get("/api/payment/availability/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].bookingStatus").value("CONFIRMED"));
    }

    @Test
    void myBookingsAndDetails_enforceAuthenticationAndOwnership() throws Exception {
        mockMvc.perform(get("/api/payment/my-bookings"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/payment/my-bookings/4"))
                .andExpect(status().isUnauthorized());

        when(paymentService.getUserBookings(10L)).thenReturn(List.of(
                new UserBookingResponse(
                        4L,
                        10L,
                        "Villa",
                        "Goa",
                        "https://example.com/villa.jpg",
                        LocalDate.of(2026, 12, 2),
                        LocalDate.of(2026, 12, 3),
                        1,
                        1,
                        12000.0,
                        "CONFIRMED",
                        "SUCCESS",
                        "order_1",
                        "pay_1",
                        LocalDateTime.now()
                )
        ));

        mockMvc.perform(get("/api/payment/my-bookings").session(authenticatedSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].bookingId").value(4))
                .andExpect(jsonPath("$[0].propertyImageUrl").value("https://example.com/villa.jpg"));

        BookingDetailsResponse details = new BookingDetailsResponse(
                4L,
                "CONFIRMED",
                LocalDateTime.now(),
                LocalDate.of(2026, 12, 2),
                LocalDate.of(2026, 12, 3),
                1,
                1,
                12000.0,
                10L,
                "Villa",
                "Goa",
                "Desc",
                "https://example.com/villa.jpg",
                12000.0,
                4,
                "Ritik Sadh",
                "ritik@example.com",
                "SUCCESS",
                12000.0,
                "order_1",
                "pay_1",
                LocalDateTime.now()
        );
        when(paymentService.getUserBookingDetails(10L, 4L)).thenReturn(details);

        mockMvc.perform(get("/api/payment/my-bookings/4").session(authenticatedSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingId").value(4))
                .andExpect(jsonPath("$.razorpayPaymentId").value("pay_1"));

        when(paymentService.getUserBookingDetails(10L, 99L))
                .thenThrow(new PaymentException(HttpStatus.FORBIDDEN, "You are not authorized to access this booking."));

        mockMvc.perform(get("/api/payment/my-bookings/99").session(authenticatedSession))
                .andExpect(status().isForbidden());
    }

    @Test
    void downloadReceipt_returnsPdfForOwnerAndBlocksUnauthenticatedOrForbidden() throws Exception {
        mockMvc.perform(get("/api/payment/my-bookings/4/receipt"))
                .andExpect(status().isUnauthorized());

        byte[] fakePdf = "%PDF-1.4\n".getBytes();
        when(paymentService.generateBookingReceiptPdf(10L, 4L)).thenReturn(fakePdf);

        mockMvc.perform(get("/api/payment/my-bookings/4/receipt").session(authenticatedSession))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"StayScape-Receipt-Booking-4.pdf\""));

        when(paymentService.generateBookingReceiptPdf(10L, 99L))
                .thenThrow(new PaymentException(HttpStatus.FORBIDDEN, "You are not authorized to access this booking."));

        mockMvc.perform(get("/api/payment/my-bookings/99/receipt").session(authenticatedSession))
                .andExpect(status().isForbidden());
    }
}
