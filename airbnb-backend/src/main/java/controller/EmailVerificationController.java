package controller;

import entity.User;
import jakarta.servlet.http.HttpSession;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import service.EmailVerificationService;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"}, allowCredentials = "true")
public class EmailVerificationController {

    private final EmailVerificationService emailVerificationService;

    public EmailVerificationController(EmailVerificationService emailVerificationService) {
        this.emailVerificationService = emailVerificationService;
    }

    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(
            @RequestBody(required = false) VerifyOtpRequest request,
            HttpSession session) {
        try {
            String email = request == null || request.email() == null ? null : request.email().trim().toLowerCase();
            String otp = request == null || request.otp() == null ? null : request.otp().trim();

            User verifiedUser = emailVerificationService.verifyOtp(email, otp);

            // Create authenticated session ONLY after successful OTP verification
            session.setAttribute("userId", verifiedUser.getId());
            session.setAttribute("userName", verifiedUser.getName());
            session.setAttribute("userEmail", verifiedUser.getEmail());
            session.setAttribute("authenticatedUser", verifiedUser);

            return ResponseEntity.ok(Map.of(
                    "message", "Email verified successfully",
                    "id", verifiedUser.getId(),
                    "name", verifiedUser.getName(),
                    "email", verifiedUser.getEmail(),
                    "role", verifiedUser.getRole(),
                    "emailVerified", true
            ));
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
        }
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<?> resendOtp(@RequestBody(required = false) ResendOtpRequest request) {
        try {
            String email = request == null || request.email() == null ? null : request.email().trim().toLowerCase();
            emailVerificationService.resendOtp(email);
            return ResponseEntity.ok(Map.of(
                    "message", "A new verification OTP has been sent to your email.",
                    "email", email == null ? "" : email
            ));
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(Map.of("message", exception.getMessage()));
        }
    }

    public record VerifyOtpRequest(String email, String otp) {}

    public record ResendOtpRequest(String email) {}
}
