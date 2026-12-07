package controller;

import entity.User;
import jakarta.servlet.http.HttpSession;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import service.PaymentService;
import service.PaymentService.CreateOrderRequest;
import service.PaymentService.PaymentException;
import service.PaymentService.VerifyPaymentRequest;
import service.PaymentService.VerifyPaymentResponse;

@RestController
@RequestMapping("/api/payment")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"}, allowCredentials = "true")
public class PaymentController {

    private final PaymentService paymentService;

    @Autowired
    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/create-order")
    public ResponseEntity<?> createOrder(
            @RequestBody(required = false) CreateOrderRequest request,
            HttpSession session) {
        User user = getAuthenticatedUser(session);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please log in to reserve this property."));
        }

        try {
            return ResponseEntity.ok(paymentService.createOrder(user.getId(), request, session));
        } catch (PaymentException ex) {
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Failed to create Razorpay order."));
        }
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verifyPayment(
            @RequestBody(required = false) VerifyPaymentRequest request,
            HttpSession session) {
        User user = getAuthenticatedUser(session);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("verified", false, "message", "Please log in to verify payment."));
        }

        try {
            VerifyPaymentResponse response = paymentService.verifyPayment(user.getId(), request, session);
            return ResponseEntity.status(response.httpStatus()).body(response);
        } catch (PaymentException ex) {
            return ResponseEntity.status(ex.getStatus())
                    .body(Map.of("verified", false, "message", ex.getMessage()));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("verified", false, "message", "Unable to verify payment."));
        }
    }

    @GetMapping("/availability/{propertyId}")
    public ResponseEntity<?> getPropertyAvailability(@PathVariable Long propertyId) {
        try {
            return ResponseEntity.ok(paymentService.getPropertyAvailability(propertyId));
        } catch (PaymentException ex) {
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping("/my-bookings")
    public ResponseEntity<?> getMyBookings(HttpSession session) {
        User user = getAuthenticatedUser(session);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please log in to view your bookings."));
        }

        try {
            return ResponseEntity.ok(paymentService.getUserBookings(user.getId()));
        } catch (PaymentException ex) {
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping("/my-bookings/{bookingId}")
    public ResponseEntity<?> getMyBookingDetails(
            @PathVariable Long bookingId,
            HttpSession session) {
        User user = getAuthenticatedUser(session);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please log in to view booking details."));
        }

        try {
            return ResponseEntity.ok(paymentService.getUserBookingDetails(user.getId(), bookingId));
        } catch (PaymentException ex) {
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping("/my-bookings/{bookingId}/receipt")
    public ResponseEntity<?> downloadBookingReceipt(
            @PathVariable Long bookingId,
            HttpSession session) {
        User user = getAuthenticatedUser(session);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Please log in to download your receipt."));
        }

        try {
            byte[] pdfBytes = paymentService.generateBookingReceiptPdf(user.getId(), bookingId);
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_PDF);
            headers.setContentDisposition(
                    ContentDisposition.attachment()
                            .filename("StayScape-Receipt-Booking-" + bookingId + ".pdf")
                            .build()
            );
            return new ResponseEntity<>(pdfBytes, headers, HttpStatus.OK);
        } catch (PaymentException ex) {
            return ResponseEntity.status(ex.getStatus()).body(Map.of("message", ex.getMessage()));
        }
    }

    private User getAuthenticatedUser(HttpSession session) {
        if (session == null) {
            return null;
        }
        Object value = session.getAttribute("authenticatedUser");
        return value instanceof User user ? user : null;
    }
}
