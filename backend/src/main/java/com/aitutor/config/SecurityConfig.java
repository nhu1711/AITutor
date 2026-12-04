package com.aitutor.config;

import com.aitutor.modules.auth.security.PasswordChangeSessionFilter;
import com.aitutor.modules.auth.security.GoogleOAuthSuccessHandler;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {
  @Bean
  UserDetailsService userDetailsService() {
    return new InMemoryUserDetailsManager();
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecurityFilterChain security(
      HttpSecurity http,
      ObjectProvider<PasswordChangeSessionFilter> passwordChangeFilter,
      GoogleOAuthSuccessHandler googleOAuthSuccessHandler,
      ObjectProvider<ClientRegistrationRepository> clientRegistrations,
      CorsConfigurationSource corsConfigurationSource)
      throws Exception {
    var csrf = CookieCsrfTokenRepository.withHttpOnlyFalse();
    csrf.setCookiePath("/");
    passwordChangeFilter.ifAvailable(
        filter -> http.addFilterBefore(filter, SecurityContextHolderFilter.class));
    var security = http.csrf(
            c ->
                c.csrfTokenRepository(csrf)
                    .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
        .cors(cors -> cors.configurationSource(corsConfigurationSource))
        .sessionManagement(s -> s.sessionFixation(f -> f.migrateSession()).maximumSessions(1))
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/error",
                        "/actuator/health",
                        "/oauth2/**",
                        "/login/oauth2/**",
                        "/api/v1/catalog/**",
                        "/api/v1/curriculum/**",
                        "/api/v1/learning/**",
                        "/api/v1/teacher/**",
                        "/api/v1/parent/**",
                        "/api/v1/auth/**",
                        "/api/v1/admin/auth/**",
                        "/api/v1/admin/assessment-sets/**")
                    .permitAll()
                    .anyRequest()
                    .denyAll())
        ;
    if (clientRegistrations.getIfAvailable() != null) {
      security.oauth2Login(login -> login.successHandler(googleOAuthSuccessHandler));
    }
    return security.build();
  }

  @Bean
  CorsConfigurationSource corsConfigurationSource(
      @Value("${app.cors.allowed-origin:http://localhost:5173}") String origin) {
    CorsConfiguration config = new CorsConfiguration();
    config.setAllowedOrigins(List.of(origin));
    config.setAllowCredentials(true);
    config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
    config.setAllowedHeaders(List.of("Content-Type", "Authorization", "X-XSRF-TOKEN"));
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", config);
    return source;
  }
}
