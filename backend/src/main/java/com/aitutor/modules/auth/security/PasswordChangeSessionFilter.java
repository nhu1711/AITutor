package com.aitutor.modules.auth.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.sql.Timestamp;
import javax.sql.DataSource;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Profile("database")
public class PasswordChangeSessionFilter extends OncePerRequestFilter {
  private final JdbcTemplate database;

  public PasswordChangeSessionFilter(DataSource dataSource) {
    this.database = new JdbcTemplate(dataSource);
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    var session = request.getSession(false);
    if (session != null && session.getAttribute("userId") instanceof Long userId) {
      Timestamp passwordChangedAt =
          database.queryForObject(
              "select password_changed_at from aitutor.users where id=?", Timestamp.class, userId);
      if (passwordChangedAt == null
          || passwordChangedAt
              .toInstant()
              .isAfter(java.time.Instant.ofEpochMilli(session.getCreationTime()))) {
        session.invalidate();
      }
    }
    chain.doFilter(request, response);
  }
}
