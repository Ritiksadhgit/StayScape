package repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import entity.Booking;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Query("""
        SELECT b FROM Booking b
        WHERE b.property.id = :propertyId
          AND b.checkInDate < :checkOutDate
          AND b.checkOutDate > :checkInDate
          AND b.bookingStatus = 'CONFIRMED'
        """)
    List<Booking> findOverlappingConfirmedBookings(
        @Param("propertyId") Long propertyId,
        @Param("checkInDate") LocalDate checkInDate,
        @Param("checkOutDate") LocalDate checkOutDate
    );

    @Query("""
        SELECT b FROM Booking b
        WHERE b.property.id = :propertyId
          AND b.checkOutDate >= :today
          AND b.bookingStatus = 'CONFIRMED'
        ORDER BY b.checkInDate ASC
        """)
    List<Booking> findUpcomingConfirmedBookings(
        @Param("propertyId") Long propertyId,
        @Param("today") LocalDate today
    );

    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);
}
