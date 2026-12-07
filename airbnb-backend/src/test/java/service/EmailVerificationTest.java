package service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import controller.EmailVerificationController;
import controller.LoginController;
import controller.SignupController;
import entity.EmailOtp;
import entity.Role;
import entity.User;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import repository.EmailOtpRepository;
import repository.UserRepository;
import service.LoginService.EmailNotVerifiedException;

@ExtendWith(MockitoExtension.class)
class EmailVerificationTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private EmailOtpRepository emailOtpRepository;

    @Mock
    private EmailService emailService;

    private PasswordEncoder passwordEncoder;
    private EmailVerificationService emailVerificationService;
    private SignupService signupService;
    private LoginService loginService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        emailVerificationService = new EmailVerificationService(
                userRepository,
                emailOtpRepository,
                emailService
        );
        signupService = new SignupService(
                userRepository,
                passwordEncoder,
                emailVerificationService
        );
        loginService = new LoginService(userRepository, passwordEncoder);

        lenient().when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            if (u.getId() == null) u.setId(101L);
            return u;
        });
        lenient().when(emailOtpRepository.save(any(EmailOtp.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void signup_savesUnverifiedUserAndSendsOtpWithoutCreatingSession() throws Exception {
        when(userRepository.findByEmail("newuser@gmail.com")).thenReturn(null);
        when(emailOtpRepository.findByEmailAndVerifiedFalse("newuser@gmail.com")).thenReturn(List.of());
        doNothing().when(emailService).sendOtpEmail(eq("newuser@gmail.com"), anyString());

        SignupController signupController = new SignupController(signupService);
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(signupController).build();
        MockHttpSession session = new MockHttpSession();

        MvcResult result = mockMvc.perform(post("/api/auth/signup")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test User\",\"email\":\"NewUser@gmail.com\",\"password\":\"secret123\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("newuser@gmail.com"))
                .andExpect(jsonPath("$.emailVerified").value(false))
                .andExpect(jsonPath("$.requiresVerification").value(true))
                .andReturn();

        assertThat(result.getRequest().getSession(false).getAttribute("authenticatedUser")).isNull();

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().isEmailVerified()).isFalse();

        ArgumentCaptor<EmailOtp> otpCaptor = ArgumentCaptor.forClass(EmailOtp.class);
        verify(emailOtpRepository).save(otpCaptor.capture());
        assertThat(otpCaptor.getValue().getOtp()).matches("\\d{6}");
        assertThat(otpCaptor.getValue().isVerified()).isFalse();
        assertThat(otpCaptor.getValue().getExpiryTime()).isAfter(LocalDateTime.now().plusMinutes(4));
    }

    @Test
    void login_blocksUnverifiedUserAndAllowsVerifiedUser() throws Exception {
        User unverified = new User();
        unverified.setId(5L);
        unverified.setName("Unverified");
        unverified.setEmail("unverified@gmail.com");
        unverified.setPassword(passwordEncoder.encode("secret123"));
        unverified.setRole(Role.GUEST);
        unverified.setEmailVerified(false);

        when(userRepository.findByEmail("unverified@gmail.com")).thenReturn(unverified);

        assertThatThrownBy(() -> loginService.login("unverified@gmail.com", "secret123"))
                .isInstanceOf(EmailNotVerifiedException.class);

        LoginController loginController = new LoginController(loginService);
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(loginController).build();

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"unverified@gmail.com\",\"password\":\"secret123\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.emailVerified").value(false));

        unverified.setEmailVerified(true);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"unverified@gmail.com\",\"password\":\"secret123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("unverified@gmail.com"));
    }

    @Test
    void verifyEmail_rejectsExpiredOrWrongOtpAndCreatesSessionOnValidOtp() throws Exception {
        User user = new User();
        user.setId(11L);
        user.setName("Ritik");
        user.setEmail("ritik@gmail.com");
        user.setRole(Role.GUEST);
        user.setEmailVerified(false);

        EmailOtp expiredOtp = new EmailOtp();
        expiredOtp.setEmail("ritik@gmail.com");
        expiredOtp.setOtp("123456");
        expiredOtp.setExpiryTime(LocalDateTime.now().minusMinutes(1));
        expiredOtp.setVerified(false);

        when(userRepository.findByEmail("ritik@gmail.com")).thenReturn(user);
        when(emailOtpRepository.findTopByEmailOrderByIdDesc("ritik@gmail.com"))
                .thenReturn(Optional.of(expiredOtp));

        assertThatThrownBy(() -> emailVerificationService.verifyOtp("ritik@gmail.com", "123456"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid or expired OTP");
        assertThat(user.isEmailVerified()).isFalse();

        EmailOtp validOtp = new EmailOtp();
        validOtp.setEmail("ritik@gmail.com");
        validOtp.setOtp("654321");
        validOtp.setExpiryTime(LocalDateTime.now().plusMinutes(5));
        validOtp.setVerified(false);

        when(emailOtpRepository.findTopByEmailOrderByIdDesc("ritik@gmail.com"))
                .thenReturn(Optional.of(validOtp));

        EmailVerificationController controller = new EmailVerificationController(emailVerificationService);
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
        MockHttpSession session = new MockHttpSession();

        // Wrong OTP rejected
        mockMvc.perform(post("/api/auth/verify-email")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ritik@gmail.com\",\"otp\":\"000000\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid or expired OTP"));
        assertThat(session.getAttribute("authenticatedUser")).isNull();

        // Valid OTP marks verified and establishes session
        mockMvc.perform(post("/api/auth/verify-email")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ritik@gmail.com\",\"otp\":\"654321\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.emailVerified").value(true));

        assertThat(user.isEmailVerified()).isTrue();
        assertThat(validOtp.isVerified()).isTrue();
        assertThat(session.getAttribute("authenticatedUser")).isInstanceOf(User.class);
    }

    @Test
    void resendOtp_invalidatesOldOtpAndSendsFreshSixDigitOtp() throws Exception {
        User user = new User();
        user.setId(12L);
        user.setName("Ritik");
        user.setEmail("resend@gmail.com");
        user.setRole(Role.GUEST);
        user.setEmailVerified(false);

        EmailOtp oldOtp = new EmailOtp();
        oldOtp.setEmail("resend@gmail.com");
        oldOtp.setOtp("111111");
        oldOtp.setExpiryTime(LocalDateTime.now().plusMinutes(2));
        oldOtp.setVerified(false);

        AtomicReference<String> sentCode = new AtomicReference<>();
        when(userRepository.findByEmail("resend@gmail.com")).thenReturn(user);
        when(emailOtpRepository.findByEmailAndVerifiedFalse("resend@gmail.com")).thenReturn(List.of(oldOtp));
        doNothing().when(emailService).sendOtpEmail(eq("resend@gmail.com"), anyString());

        EmailVerificationController controller = new EmailVerificationController(emailVerificationService);
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(controller).build();

        mockMvc.perform(post("/api/auth/resend-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"resend@gmail.com\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("resend@gmail.com"));

        assertThat(oldOtp.isVerified()).isTrue();
        ArgumentCaptor<String> codeCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendOtpEmail(eq("resend@gmail.com"), codeCaptor.capture());
        sentCode.set(codeCaptor.getValue());
        assertThat(sentCode.get()).matches("\\d{6}");
    }
}
