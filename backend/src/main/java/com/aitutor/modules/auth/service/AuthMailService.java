package com.aitutor.modules.auth.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class AuthMailService {
  private final JavaMailSender sender;
  private final String from;

  public AuthMailService(
      JavaMailSender sender, @Value("${MAIL_FROM:no-reply@ai-tutor.local}") String from) {
    this.sender = sender;
    this.from = from;
  }

  public void sendOtp(String email, String code, String purpose, int minutes) {
    SimpleMailMessage m = new SimpleMailMessage();
    m.setFrom(from);
    m.setTo(email);
    m.setSubject(
        purpose.equals("EMAIL_VERIFICATION")
            ? "Xác thực email AI Tutor"
            : "Đặt lại mật khẩu AI Tutor");
    m.setText("Mã xác thực của bạn là: " + code + "\nMã có hiệu lực trong " + minutes + " phút.");
    sender.send(m);
  }
}
