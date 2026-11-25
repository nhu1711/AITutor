package com.aitutor.modules.admin.service;

import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import jakarta.servlet.http.HttpSession;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminAuthService {
  private final JdbcTemplate database;
  private final PasswordEncoder passwords;
  private final TotpService totp;
  private final MfaSecretCipher cipher;
  private final SecureRandom random = new SecureRandom();
  private final String issuer;

  public AdminAuthService(
      JdbcTemplate database,
      PasswordEncoder passwords,
      TotpService totp,
      MfaSecretCipher cipher,
      @Value("${MFA_ISSUER:AI Tutor}") String issuer) {
    this.database = database;
    this.passwords = passwords;
    this.totp = totp;
    this.cipher = cipher;
    this.issuer = issuer;
  }

  public Map<String, Object> login(String identifier, String password, HttpSession session) {
    var users =
        database.query(
            "select id,username,email,password_hash,status from aitutor.users "
                + "where role='ADMIN' and (lower(username)=lower(?) or lower(email)=lower(?))",
            (rs, row) ->
                new Object[] {
                  rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5)
                },
            identifier,
            identifier);
    if (users.isEmpty()
        || !passwords.matches(password, (String) users.get(0)[3])
        || !"ACTIVE".equals(users.get(0)[4])) {
      throw new IllegalArgumentException("Invalid administrator credentials");
    }
    long id = (Long) users.get(0)[0];
    session.setAttribute("adminPasswordUserId", id);
    audit(id, "ADMIN_LOGIN_PASSWORD_ACCEPTED");
    Boolean enabled =
        database.queryForObject(
            "select enabled_at is not null from aitutor.admin_mfa_credentials where user_id=?",
            Boolean.class,
            id);
    return Map.of("mfaRequired", true, "mfaEnrolled", Boolean.TRUE.equals(enabled));
  }

  @Transactional
  public Map<String, String> setup(HttpSession session) {
    long id = passwordUser(session);
    Boolean alreadyEnabled =
        database.queryForObject(
            "select enabled_at is not null from aitutor.admin_mfa_credentials where user_id=?",
            Boolean.class,
            id);
    if (Boolean.TRUE.equals(alreadyEnabled)) {
      throw new IllegalArgumentException("MFA is already enabled for this administrator");
    }
    String secret = totp.newSecret();
    database.update("insert into aitutor.admin_mfa_credentials(user_id,encrypted_totp_secret,mfa_required,updated_at) values(?,?,true,now()) "
        + "on conflict(user_id) do update set encrypted_totp_secret=excluded.encrypted_totp_secret,enabled_at=null,updated_at=now()", id, cipher.encrypt(secret));
    String label = URLEncoder.encode(issuer + ":" + currentEmail(id), StandardCharsets.UTF_8);
    return Map.of("otpauthUri", "otpauth://totp/" + label + "?secret=" + secret + "&issuer=" + URLEncoder.encode(issuer, StandardCharsets.UTF_8) + "&algorithm=SHA1&digits=6&period=30");
  }

  @Transactional
  public Map<String, Object> confirm(String code, HttpSession session) {
    long id = passwordUser(session);
    String secret = secret(id);
    if (!totp.matches(secret, code, totp.currentCounter())) throw new IllegalArgumentException("Invalid authenticator code");
    database.update("update aitutor.admin_mfa_credentials set enabled_at=now(),last_totp_counter=null,updated_at=now() where user_id=?", id);
    audit(id, "ADMIN_MFA_ENROLLED");
    return Map.of("recoveryCodes", recoveryCodes(id));
  }

  @Transactional
  public Map<String, Object> verify(String code, HttpSession session) {
    long id = passwordUser(session);
    Long last = database.queryForObject("select last_totp_counter from aitutor.admin_mfa_credentials where user_id=? and enabled_at is not null", Long.class, id);
    Long counter = totp.matchingCounter(secret(id), code, totp.currentCounter());
    if (counter == null || (last != null && last >= counter)) throw new IllegalArgumentException("Invalid or previously used authenticator code");
    database.update("update aitutor.admin_mfa_credentials set last_totp_counter=?,updated_at=now() where user_id=?", counter, id);
    session.setAttribute("adminMfaUserId", id);
    audit(id, "ADMIN_MFA_VERIFIED");
    return Map.of("role", "ADMIN");
  }

  @Transactional
  public Map<String, Object> verifyRecovery(String code, HttpSession session) {
    long id = passwordUser(session);
    var codes = database.query("select id,code_hash from aitutor.admin_recovery_codes where user_id=? and used_at is null for update", (rs, row) -> new Object[] {rs.getLong(1), rs.getString(2)}, id);
    for (Object[] candidate : codes) {
      if (passwords.matches(code, (String) candidate[1])) {
        database.update("update aitutor.admin_recovery_codes set used_at=now() where id=?", candidate[0]);
        session.setAttribute("adminMfaUserId", id);
        audit(id, "ADMIN_MFA_RECOVERY_CODE_USED");
        return Map.of("role", "ADMIN");
      }
    }
    throw new IllegalArgumentException("Invalid recovery code");
  }

  public Map<String, Object> me(HttpSession session) {
    long id = mfaUser(session);
    return Map.of("id", id, "role", "ADMIN", "email", currentEmail(id));
  }

  public void logout(HttpSession session) {
    Object userId = session.getAttribute("adminMfaUserId");
    if (userId instanceof Long id) {
      audit(id, "ADMIN_LOGOUT");
    }
    session.invalidate();
  }

  public void recordMfaFailure(HttpSession session) {
    Object userId = session.getAttribute("adminPasswordUserId");
    if (userId instanceof Long id) {
      audit(id, "ADMIN_MFA_FAILED");
    }
  }

  public void recordLoginFailure() {
    database.update("insert into aitutor.audit_logs(action) values(?)", "ADMIN_LOGIN_FAILED");
  }
  public long mfaUser(HttpSession session) { Object id = session.getAttribute("adminMfaUserId"); if (!(id instanceof Long value)) throw new AuthenticationRequiredException(); return value; }
  private long passwordUser(HttpSession session) { Object id = session.getAttribute("adminPasswordUserId"); if (!(id instanceof Long value)) throw new AuthenticationRequiredException(); return value; }
  private String secret(long id) { String value = database.queryForObject("select encrypted_totp_secret from aitutor.admin_mfa_credentials where user_id=?", String.class, id); if (value == null) throw new IllegalArgumentException("Set up MFA first"); return cipher.decrypt(value); }
  private String currentEmail(long id) { return database.queryForObject("select email from aitutor.users where id=?", String.class, id); }
  private void audit(long id, String action) { database.update("insert into aitutor.audit_logs(actor_user_id,target_user_id,action) values(?,?,?)", id,id,action); }
  private String[] recoveryCodes(long id) { String[] codes=new String[8]; for(int i=0;i<codes.length;i++){ codes[i]=String.format("%08d",random.nextInt(100_000_000)); database.update("insert into aitutor.admin_recovery_codes(user_id,code_hash) values(?,?)",id,passwords.encode(codes[i])); } return codes; }
}
