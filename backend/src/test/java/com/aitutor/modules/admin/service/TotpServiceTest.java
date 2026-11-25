package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class TotpServiceTest {
  @Test
  void verifiesCodeAndReturnsTheMatchingCounter() {
    TotpService service = new TotpService();
    String secret = service.newSecret();
    long counter = 1_234_567L;
    String code = String.format("%06d", service.codeForCounter(secret, counter));

    assertTrue(service.matches(secret, code, counter));
    assertEquals(counter, service.matchingCounter(secret, code, counter));
    assertFalse(service.matches(secret, "000000", counter) && !"000000".equals(code));
  }
}
