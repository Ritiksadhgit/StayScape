package service;

import entity.EmailOtp;
import entity.User;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import repository.EmailOtpRepository;
import repository.UserRepository;

@Service
public class EmailVerificationService {

    private static final int OTP_EXPIRY_MINUTES = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final EmailOtpRepository emailOtpRepository;
    private final EmailService emailService;

    public EmailVerificationService(
            UserRepository userRepository,
            EmailOtpRepository emailOtpRepository,
            EmailService emailService) {
        this.userRepository = userRepository;
        this.emailOtpRepository = emailOtpRepository;
        this.emailService = emailService;
    }

    @Transactional
    public void sendOtp(String email) {
        String normalizedEmail = normalizeEmail(email);
        if (normalizedEmail == null) {
            throw new IllegalArgumentException("Email is required");
        }

        // Invalidate any previously issued unverified OTPs for this email
        List<EmailOtp> activeOtps = emailOtpRepository.findByEmailAndVerifiedFalse(normalizedEmail);
        for (EmailOtp existing : activeOtps) {
            existing.setVerified(true);
        }
        if (!activeOtps.isEmpty()) {
            emailOtpRepository.saveAll(activeOtps);
        }

        String otpCode = generateSixDigitOtp();

        EmailOtp emailOtp = new EmailOtp();
        emailOtp.setEmail(normalizedEmail);
        emailOtp.setOtp(otpCode);
        emailOtp.setExpiryTime(LocalDateTime.now().plusMinutes(OTP_EXPIRY_MINUTES));
        emailOtp.setVerified(false);
        emailOtpRepository.save(emailOtp);

        emailService.sendOtpEmail(normalizedEmail, otpCode);
    }

    @Transactional
    public void resendOtp(String email) {
        String normalizedEmail = normalizeEmail(email);
        if (normalizedEmail == null) {
            throw new IllegalArgumentException("Email is required");
        }

        User user = userRepository.findByEmail(normalizedEmail);
        if (user == null) {
            throw new IllegalArgumentException("User not found");
        }
        if (user.isEmailVerified()) {
            throw new IllegalArgumentException("Email is already verified. Please log in.");
        }

        sendOtp(normalizedEmail);
    }

    @Transactional
    public User verifyOtp(String email, String otp) {
        String normalizedEmail = normalizeEmail(email);
        String trimmedOtp = otp == null ? null : otp.trim();

        if (normalizedEmail == null || trimmedOtp == null || trimmedOtp.isBlank()) {
            throw new IllegalArgumentException("Email and OTP are required");
        }

        User user = userRepository.findByEmail(normalizedEmail);
        if (user == null) {
            throw new IllegalArgumentException("User not found");
        }
        if (user.isEmailVerified()) {
            return user;
        }

        EmailOtp latestOtp = emailOtpRepository.findTopByEmailOrderByIdDesc(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired OTP"));

        if (latestOtp.isVerified() || latestOtp.getExpiryTime().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("Invalid or expired OTP");
        }

        boolean matches = MessageDigest.isEqual(
                latestOtp.getOtp().getBytes(StandardCharsets.UTF_8),
                trimmedOtp.getBytes(StandardCharsets.UTF_8)
        );
        if (!matches) {
            throw new IllegalArgumentException("Invalid or expired OTP");
        }

        latestOtp.setVerified(true);
        emailOtpRepository.save(latestOtp);

        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String generateSixDigitOtp() {
        int code = 100000 + SECURE_RANDOM.nextInt(900000);
        return String.valueOf(code);
    }

    private String normalizeEmail(String email) {
        if (email == null || email.isBlank()) {
            return null;
        }
        return email.trim().toLowerCase();
    }
}
