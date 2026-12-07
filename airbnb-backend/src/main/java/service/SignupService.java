package service;

import entity.Role;
import entity.User;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import repository.UserRepository;

@Service
public class SignupService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailVerificationService emailVerificationService;

    public SignupService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EmailVerificationService emailVerificationService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailVerificationService = emailVerificationService;
    }

    @Transactional
    public User signup(String name, String email, String password) {
        String trimmedName = name == null ? null : name.trim();
        String normalizedEmail = email == null ? null : email.trim().toLowerCase();

        if (trimmedName == null || trimmedName.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
        if (normalizedEmail == null || normalizedEmail.isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        if (password == null || password.length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters");
        }

        User existing = userRepository.findByEmail(normalizedEmail);
        if (existing != null) {
            if (!existing.isEmailVerified()) {
                throw new IllegalArgumentException(
                        "Email is already registered but not verified. Please verify your email OTP."
                );
            }
            throw new IllegalArgumentException("Email is already registered");
        }

        User user = new User();
        user.setName(trimmedName);
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(Role.GUEST);
        user.setEmailVerified(false);

        User savedUser = userRepository.save(user);
        emailVerificationService.sendOtp(savedUser.getEmail());
        return savedUser;
    }
}
