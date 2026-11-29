package com.aitutor.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;

class GoogleOAuthClientConfigTest {
  private final ApplicationContextRunner contexts = new ApplicationContextRunner()
      .withInitializer(context -> context.getEnvironment().setActiveProfiles("database"))
      .withUserConfiguration(GoogleOAuthClientConfig.class);

  @Test
  void skipsGoogleRegistrationWithoutBothCredentials() {
    contexts.run(context -> assertThat(context).doesNotHaveBean(ClientRegistrationRepository.class));
    contexts.withPropertyValues("GOOGLE_CLIENT_ID=test-id")
        .run(context -> assertThat(context).doesNotHaveBean(ClientRegistrationRepository.class));
  }

  @Test
  void preservesGoogleRegistrationWhenConfigured() {
    contexts.withPropertyValues("GOOGLE_CLIENT_ID=test-id", "GOOGLE_CLIENT_SECRET=test-secret")
        .run(context -> assertThat(context.getBean(ClientRegistrationRepository.class)
            .findByRegistrationId("google")).isNotNull());
  }
}
