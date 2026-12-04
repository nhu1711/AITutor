package com.aitutor.modules.auth.service;

import jakarta.servlet.http.HttpSession;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GoogleOAuthService {
  private final JdbcTemplate database;
  private final String stateSecret;
  private final SecureRandom random = new SecureRandom();

  public GoogleOAuthService(JdbcTemplate database, @Value("${OTP_HMAC_SECRET:}") String stateSecret) {
    this.database = database;
    this.stateSecret = stateSecret;
  }

  @Transactional
  public String handleVerifiedGoogleIdentity(String subject, String email, HttpSession session) {
    String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
    var identities = database.queryForList(
        "select u.id,u.role,u.status from aitutor.auth_identities i join aitutor.users u on u.id=i.user_id where i.provider='GOOGLE' and i.provider_user_id=?",
        subject);
    if (!identities.isEmpty()) {
      Map<String, Object> identity = identities.get(0);
      if (!"ACTIVE".equals(identity.get("status"))) throw new IllegalArgumentException("This account is not active");
      session.setAttribute("userId", ((Number) identity.get("id")).longValue());
      session.setAttribute("role", identity.get("role"));
      return "existing:" + identity.get("role");
    }
    var sameEmailUsers =
        database.queryForList(
            "select id,role,status from aitutor.users where lower(email)=?", normalizedEmail);
    if (!sameEmailUsers.isEmpty()) {
      Map<String, Object> localUser = sameEmailUsers.get(0);
      if ("ADMIN".equals(localUser.get("role"))) {
        throw new IllegalArgumentException("Google sign-in is not available for administrators");
      }
      if (!"ACTIVE".equals(localUser.get("status"))) {
        throw new IllegalArgumentException("This account is not active");
      }
      long userId = ((Number) localUser.get("id")).longValue();
      database.update(
          "insert into aitutor.auth_identities(user_id,provider,provider_user_id,provider_email) values(?,'GOOGLE',?,?)",
          userId,
          subject,
          normalizedEmail);
      session.setAttribute("userId", userId);
      session.setAttribute("role", localUser.get("role"));
      return "existing:" + localUser.get("role");
    }
    String token = randomToken();
    database.update("insert into aitutor.oauth_registration_states(state_token_hash,provider,provider_user_id,provider_email,expires_at) values(?,'GOOGLE',?,?,now()+interval '10 minutes')", hmac(token), subject, normalizedEmail);
    session.setAttribute("oauthRegistrationToken", token);
    return "register";
  }


  @Transactional
  public String completeRegistration(String username, String role, HttpSession session) {
    if (!("STUDENT".equals(role) || "TEACHER".equals(role) || "PARENT".equals(role)))
      throw new IllegalArgumentException("Invalid role");
    Object rawToken = session.getAttribute("oauthRegistrationToken");
    if (!(rawToken instanceof String token)) throw new IllegalArgumentException("OAuth registration expired");
    var states = database.queryForList("select id,provider_user_id,provider_email from aitutor.oauth_registration_states where state_token_hash=? and used_at is null and expires_at>now() for update", hmac(token));
    if (states.isEmpty()) throw new IllegalArgumentException("OAuth registration expired");
    Map<String, Object> state = states.get(0);
    Integer existing = database.queryForObject("select count(*) from aitutor.users where lower(username)=lower(?) or lower(email)=?", Integer.class, username, state.get("provider_email"));
    if (existing != null && existing > 0) throw new IllegalArgumentException("Username or email is unavailable");
    String approvalStatus = "TEACHER".equals(role) ? "PENDING" : "NOT_APPLICABLE";
    database.update("insert into aitutor.users(username,email,role,status,email_verified_at,teacher_approval_status) values(?,?,?,'ACTIVE',now(),?)", username, state.get("provider_email"), role, approvalStatus);
    Long userId = database.queryForObject("select id from aitutor.users where lower(email)=?", Long.class, state.get("provider_email"));
    database.update("insert into aitutor.auth_identities(user_id,provider,provider_user_id,provider_email) values(?,'GOOGLE',?,?)", userId, state.get("provider_user_id"), state.get("provider_email"));
    database.update("update aitutor.oauth_registration_states set used_at=now() where id=?", state.get("id"));
    session.removeAttribute("oauthRegistrationToken");
    session.setAttribute("userId", userId);
    session.setAttribute("role", role);
    return role;
  }

  private String randomToken() { byte[] value = new byte[32]; random.nextBytes(value); return Base64.getUrlEncoder().withoutPadding().encodeToString(value); }
  private String hmac(String value) { try { Mac mac = Mac.getInstance("HmacSHA256"); mac.init(new SecretKeySpec(stateSecret.getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA256")); return Base64.getEncoder().encodeToString(mac.doFinal(value.getBytes(java.nio.charset.StandardCharsets.UTF_8))); } catch (Exception error) { throw new IllegalStateException("OAuth registration unavailable", error); } }
}
