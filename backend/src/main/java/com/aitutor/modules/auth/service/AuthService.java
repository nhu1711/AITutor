package com.aitutor.modules.auth.service;

import com.aitutor.modules.auth.dto.AuthRequests.Change;
import com.aitutor.modules.auth.dto.AuthRequests.Login;
import com.aitutor.modules.auth.dto.AuthRequests.Otp;
import com.aitutor.modules.auth.dto.AuthRequests.Register;
import com.aitutor.modules.auth.dto.AuthRequests.Reset;
import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
  private final JdbcTemplate database;
  private final PasswordEncoder passwordEncoder;
  private final AuthMailService mailService;
  private final String otpSecret;
  private final int otpExpirySeconds;
  private final int resendCooldownSeconds;
  private final int maxOtpAttempts;
  private final SecureRandom secureRandom = new SecureRandom();

  public AuthService(
      JdbcTemplate database,
      PasswordEncoder passwordEncoder,
      AuthMailService mailService,
      @Value("${OTP_HMAC_SECRET:}") String otpSecret,
      @Value("${OTP_EXPIRY_SECONDS:300}") int otpExpirySeconds,
      @Value("${OTP_RESEND_COOLDOWN_SECONDS:60}") int resendCooldownSeconds,
      @Value("${OTP_MAX_ATTEMPTS:5}") int maxOtpAttempts) {
    this.database = database;
    this.passwordEncoder = passwordEncoder;
    this.mailService = mailService;
    this.otpSecret = otpSecret;
    this.otpExpirySeconds = otpExpirySeconds;
    this.resendCooldownSeconds = resendCooldownSeconds;
    this.maxOtpAttempts = maxOtpAttempts;
  }

  @Transactional
  public void register(Register request) {
    requireSamePassword(request.password(), request.confirmPassword());
    String email = normalizeEmail(request.email());
    Integer existing =
        database.queryForObject(
            "select count(*) from aitutor.users where lower(username)=lower(?) or lower(email)=?",
            Integer.class,
            request.username(),
            email);
    if (existing != null && existing > 0)
      throw new IllegalArgumentException("Username or email is unavailable");
    String approvalStatus =
        "TEACHER".equals(request.role()) ? "PENDING" : "NOT_APPLICABLE";
    database.update(
        "insert into"
            + " aitutor.users(username,email,password_hash,role,status,teacher_approval_status)"
            + " values(?,?,?,?,?,?)",
        request.username(),
        email,
        passwordEncoder.encode(request.password()),
        request.role(),
        "INACTIVE",
        approvalStatus);
    issueOtp(email, "EMAIL_VERIFICATION");
  }

  @Transactional(noRollbackFor = IllegalArgumentException.class)
  public void verifyEmail(Otp request) {
    long userId = verifyOtp(request, "EMAIL_VERIFICATION");
    database.update(
        "update aitutor.users set email_verified_at=now(),status='ACTIVE' where id=?", userId);
  }

  @Transactional
  public void resendVerification(String email) {
    issueOtp(normalizeEmail(email), "EMAIL_VERIFICATION");
  }

  @Transactional
  public void requestPasswordReset(String email) {
    var users =
        database.queryForList(
            "select id from aitutor.users where lower(email)=lower(?) and email_verified_at is not"
                + " null and status='ACTIVE'",
            Long.class,
            normalizeEmail(email));
    if (!users.isEmpty()) issueOtp(normalizeEmail(email), "PASSWORD_RESET");
  }

  @Transactional(noRollbackFor = IllegalArgumentException.class)
  public String verifyResetOtp(Otp request) {
    long userId = verifyOtp(request, "PASSWORD_RESET");
    String token = randomToken();
    database.update(
        "insert into aitutor.password_reset_authorizations(user_id,token_hash,expires_at)"
            + " values(?,?,now()+interval '10 minutes')",
        userId,
        hmac(token));
    return token;
  }

  @Transactional
  public void resetPassword(Reset request, String authorization) {
    requireSamePassword(request.password(), request.confirmPassword());
    if (authorization == null || authorization.isBlank()) {
      throw new IllegalArgumentException("Reset authorization is invalid or expired");
    }
    var users =
        database.queryForList(
            "select user_id from aitutor.password_reset_authorizations where token_hash=? and"
                + " used_at is null and expires_at>now() for update",
            Long.class,
            hmac(authorization));
    if (users.isEmpty())
      throw new IllegalArgumentException("Reset authorization is invalid or expired");
    database.update(
        "update aitutor.password_reset_authorizations set used_at=now() where token_hash=?",
        hmac(authorization));
    updatePassword(users.get(0), request.password());
  }

  public Map<String, Object> login(Login request, HttpSession session) {
    var users =
        database.query(
            "select"
                + " id,username,email,role,status,email_verified_at,teacher_approval_status,password_hash"
                + " from aitutor.users where lower(username)=lower(?) or lower(email)=lower(?)",
            (rs, index) ->
                new Object[] {
                  rs.getLong(1),
                  rs.getString(2),
                  rs.getString(3),
                  rs.getString(4),
                  rs.getString(5),
                  rs.getTimestamp(6) != null,
                  rs.getString(7),
                  rs.getString(8)
                },
            request.identifier(),
            request.identifier());
    if (users.isEmpty() || !passwordEncoder.matches(request.password(), (String) users.get(0)[7]))
      throw new IllegalArgumentException("Invalid credentials");
    Object[] user = users.get(0);
    if ("ADMIN".equals(user[3])) {
      throw new AccountAccessDeniedException("Use the administrator sign-in page");
    }
    if (!(Boolean) user[5])
      throw new AccountAccessDeniedException("Verify your email before signing in");
    if (!"ACTIVE".equals(user[4]))
      throw new AccountAccessDeniedException("This account is not active");
    session.setAttribute("userId", user[0]);
    session.setAttribute("role", user[3]);
    return profile(user);
  }

  public Map<String, Object> currentUser(HttpSession session) {
    Object userId = session.getAttribute("userId");
    if (userId == null) throw new AuthenticationRequiredException();
    var users =
        database.query(
            "select"
                + " id,username,email,role,status,email_verified_at,teacher_approval_status,password_hash"
                + " from aitutor.users where id=?",
            (rs, index) ->
                new Object[] {
                  rs.getLong(1),
                  rs.getString(2),
                  rs.getString(3),
                  rs.getString(4),
                  rs.getString(5),
                  rs.getTimestamp(6) != null,
                  rs.getString(7),
                  rs.getString(8)
                },
            userId);
    if (users.isEmpty()) throw new AuthenticationRequiredException();
    return profile(users.get(0));
  }

  @Transactional
  public void changePassword(Change request, HttpSession session) {
    requireSamePassword(request.newPassword(), request.confirmPassword());
    Object userId = session.getAttribute("userId");
    if (userId == null) throw new AuthenticationRequiredException();
    String hash =
        database.queryForObject(
            "select password_hash from aitutor.users where id=?", String.class, userId);
    if (!passwordEncoder.matches(request.currentPassword(), hash))
      throw new IllegalArgumentException("Current password is incorrect");
    updatePassword((Long) userId, request.newPassword());
    session.invalidate();
  }

  private long verifyOtp(Otp request, String purpose) {
    var otpRows =
        database.query(
            "select o.id,o.user_id,o.code_hmac,o.expires_at,o.attempts from aitutor.email_otps o"
                + " join aitutor.users u on u.id=o.user_id where lower(u.email)=lower(?) and"
                + " o.purpose=? and o.used_at is null and o.invalidated_at is null order by"
                + " o.created_at desc limit 1 for update",
            (rs, index) ->
                new Object[] {
                  rs.getLong(1),
                  rs.getLong(2),
                  rs.getString(3),
                  rs.getTimestamp(4).toInstant(),
                  rs.getInt(5)
                },
            normalizeEmail(request.email()),
            purpose);
    if (otpRows.isEmpty()) throw new IllegalArgumentException("Invalid or expired code");
    Object[] otp = otpRows.get(0);
    boolean invalid =
        ((Instant) otp[3]).isBefore(Instant.now())
            || (int) otp[4] >= maxOtpAttempts
            || !MessageDigest.isEqual(
                ((String) otp[2]).getBytes(StandardCharsets.UTF_8),
                hmac(request.code()).getBytes(StandardCharsets.UTF_8));
    if (invalid) {
      database.update("update aitutor.email_otps set attempts=attempts+1 where id=?", otp[0]);
      throw new IllegalArgumentException("Invalid or expired code");
    }
    database.update("update aitutor.email_otps set used_at=now() where id=?", otp[0]);
    return (Long) otp[1];
  }

  private void issueOtp(String email, String purpose) {
    ensureOtpSecret();
    var users =
        database.queryForList(
            "select id from aitutor.users where lower(email)=lower(?)", Long.class, email);
    if (users.isEmpty()) return;
    long userId = users.get(0);
    int recent =
        database.queryForObject(
            "select count(*) from aitutor.email_otps where user_id=? and purpose=? and"
                + " created_at>now()-(? * interval '1 second')",
            Integer.class,
            userId,
            purpose,
            resendCooldownSeconds);
    if (recent > 0)
      throw new IllegalArgumentException("Please wait before requesting another code");
    database.update(
        "update aitutor.email_otps set invalidated_at=now() where user_id=? and purpose=? and"
            + " used_at is null and invalidated_at is null",
        userId,
        purpose);
    String code = String.format("%06d", secureRandom.nextInt(1_000_000));
    database.update(
        "insert into aitutor.email_otps(user_id,purpose,code_hmac,expires_at) values(?,?,?,now()+(?"
            + " * interval '1 second'))",
        userId,
        purpose,
        hmac(code),
        otpExpirySeconds);
    mailService.sendOtp(email, code, purpose, Math.max(1, otpExpirySeconds / 60));
  }

  private void updatePassword(long userId, String password) {
    database.update(
        "update aitutor.users set password_hash=?,password_changed_at=now(),updated_at=now() where"
            + " id=?",
        passwordEncoder.encode(password),
        userId);
    database.update(
        "update aitutor.password_reset_authorizations set used_at=now() where user_id=? and used_at"
            + " is null",
        userId);
  }

  private Map<String, Object> profile(Object[] user) {
    return Map.of(
        "id",
        user[0],
        "username",
        user[1],
        "email",
        user[2],
        "role",
        user[3],
        "status",
        user[4],
        "emailVerified",
        user[5],
        "teacherApprovalStatus",
        user[6]);
  }

  private void requireSamePassword(String password, String confirmation) {
    if (!password.equals(confirmation))
      throw new IllegalArgumentException("Passwords do not match");
  }

  private String normalizeEmail(String value) {
    return value.trim().toLowerCase(Locale.ROOT);
  }

  private void ensureOtpSecret() {
    if (otpSecret.isBlank()) throw new IllegalStateException("OTP_HMAC_SECRET is not configured");
  }

  private String randomToken() {
    byte[] value = new byte[32];
    secureRandom.nextBytes(value);
    return Base64.getUrlEncoder().withoutPadding().encodeToString(value);
  }

  private String hmac(String value) {
    ensureOtpSecret();
    try {
      Mac mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(otpSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
      return Base64.getEncoder()
          .encodeToString(mac.doFinal(value.getBytes(StandardCharsets.UTF_8)));
    } catch (Exception exception) {
      throw new IllegalStateException("OTP service unavailable", exception);
    }
  }
}
