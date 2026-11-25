package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import java.util.Base64;
import org.junit.jupiter.api.Test;

class MfaSecretCipherTest {
  @Test
  void encryptsAndDecryptsWithoutPersistingPlaintext() {
    String key = Base64.getEncoder().encodeToString(new byte[32]);
    MfaSecretCipher cipher = new MfaSecretCipher(key);

    String encrypted = cipher.encrypt("TOTP-SECRET-EXAMPLE");

    assertNotEquals("TOTP-SECRET-EXAMPLE", encrypted);
    assertEquals("TOTP-SECRET-EXAMPLE", cipher.decrypt(encrypted));
  }
}
