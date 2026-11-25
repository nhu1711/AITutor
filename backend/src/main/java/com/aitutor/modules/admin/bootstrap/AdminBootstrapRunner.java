package com.aitutor.modules.admin.bootstrap;

import java.io.Console;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "ADMIN_BOOTSTRAP", havingValue = "true")
public class AdminBootstrapRunner implements ApplicationRunner {
  private final JdbcTemplate database;
  private final PasswordEncoder passwords;

  public AdminBootstrapRunner(JdbcTemplate database, PasswordEncoder passwords) {
    this.database = database;
    this.passwords = passwords;
  }

  @Override
  public void run(ApplicationArguments args) {
    Console console = System.console();
    if (console == null) {
      throw new IllegalStateException("Admin bootstrap requires an interactive terminal");
    }
    String username = console.readLine("Admin username: ").trim();
    String email = console.readLine("Admin email: ").trim().toLowerCase();
    char[] password = console.readPassword("Admin password: ");
    try {
      create(username, email, new String(password));
    } finally {
      java.util.Arrays.fill(password, '\0');
    }
  }

  @Transactional
  void create(String username, String email, String password) {
    if (!username.matches("[A-Za-z0-9_.-]{3,80}")) {
      throw new IllegalArgumentException("Admin username must contain 3-80 allowed characters");
    }
    if (!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
      throw new IllegalArgumentException("Admin email is invalid");
    }
    if (!password.matches("(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{10,128}")) {
      throw new IllegalArgumentException("Admin password does not meet security requirements");
    }
    database.execute("select pg_advisory_xact_lock(918273645)");
    Integer count = database.queryForObject("select count(*) from aitutor.users where role='ADMIN'", Integer.class);
    if (count != null && count > 0) {
      throw new IllegalStateException("An administrator already exists");
    }
    database.update(
        "insert into aitutor.users(username,email,password_hash,role,status,email_verified_at,teacher_approval_status) values(?,?,?,'ADMIN','ACTIVE',now(),'NOT_APPLICABLE')",
        username,
        email,
        passwords.encode(password));
    Long id =
        database.queryForObject(
            "select id from aitutor.users where lower(email)=lower(?)", Long.class, email);
    database.update(
        "insert into aitutor.admin_mfa_credentials(user_id,mfa_required,bootstrap_created_at) values(?,true,now())",
        id);
    database.update(
        "insert into aitutor.audit_logs(actor_user_id,target_user_id,action) values(?,?,?)",
        id,
        id,
        "ADMIN_BOOTSTRAPPED");
  }
}
