package controller;

import entity.User;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import service.SignupService;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"}, allowCredentials = "true")
public class SignupController {

    private final SignupService signupService;

    public SignupController(SignupService signupService) {
        this.signupService = signupService;
    }

    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody(required = false) SignupRequest request) {
        if (request == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Signup details are required"));
        }

        try {
            User user = signupService.signup(
                    request.name(),
                    request.email(),
                    request.password()
            );

            // Do NOT create authenticated session until email OTP is verified
            return ResponseEntity.status(HttpStatus.CREATED).body(
                    Map.of(
                            "message", "Account created. Please verify the OTP sent to your email.",
                            "id", user.getId(),
                            "name", user.getName(),
                            "email", user.getEmail(),
                            "emailVerified", false,
                            "requiresVerification", true
                    )
            );
        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", exception.getMessage())
            );
        }
    }

    public record SignupRequest(
            String name,
            String email,
            String password
    ) {}
}
