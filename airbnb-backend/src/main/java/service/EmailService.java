package service;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String fromEmail;

    public EmailService(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSender = mailSenderProvider.getIfAvailable();
    }

    public void sendOtpEmail(String toEmail, String otp) {
        if (mailSender == null || fromEmail == null || fromEmail.isBlank()) {
            throw new IllegalStateException("Email service is not configured on the server.");
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromEmail);
        message.setTo(toEmail);
        message.setSubject("StayScape - Verify your email address");
        message.setText(
                "Welcome to StayScape!\n\n"
                + "Your email verification OTP is: " + otp + "\n\n"
                + "This code will expire in 5 minutes. Do not share this code with anyone.\n"
        );

        mailSender.send(message);
    }
}
