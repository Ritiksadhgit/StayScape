package repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import entity.Payment;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByRazorpayOrderId(String razorpayOrderId);

    Optional<Payment> findByRazorpayPaymentId(String razorpayPaymentId);

    Optional<Payment> findByBookingId(Long bookingId);
}
