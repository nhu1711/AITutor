package com.aitutor.modules.auth.security;

import com.aitutor.modules.auth.service.GoogleOAuthService;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

@Component
public class GoogleOAuthSuccessHandler implements AuthenticationSuccessHandler {
  private final GoogleOAuthService oauth;
  private final String frontendOrigin;

  public GoogleOAuthSuccessHandler(
      GoogleOAuthService oauth,
      @Value("${FRONTEND_ORIGIN:http://localhost:5173}") String frontendOrigin) {
    this.oauth = oauth;
    this.frontendOrigin = frontendOrigin;
  }

  @Override
  public void onAuthenticationSuccess(
      HttpServletRequest request, HttpServletResponse response, Authentication authentication)
      throws IOException, ServletException {
    if (!(authentication.getPrincipal() instanceof OidcUser user)
        || !Boolean.TRUE.equals(user.getEmailVerified())) {
      response.sendRedirect(frontendOrigin + "/oauth/error?reason=email-not-verified");
      return;
    }
    String outcome;
    try {
      outcome =
          oauth.handleVerifiedGoogleIdentity(user.getSubject(), user.getEmail(), request.getSession());
    } catch (IllegalArgumentException exception) {
      response.sendRedirect(frontendOrigin + "/oauth/error?reason=identity-unavailable");
      return;
    }
    if (outcome.startsWith("existing:")) {
      String role = outcome.substring("existing:".length());
      response.sendRedirect(frontendOrigin + ("STUDENT".equals(role) ? "/student"
          : "PARENT".equals(role) ? "/parent" : "/teacher"));
    } else if ("register".equals(outcome)) {
      response.sendRedirect(frontendOrigin + "/oauth/complete-registration");
    } else {
      response.sendRedirect(frontendOrigin + "/oauth/error?reason=email-exists");
    }
  }
}
