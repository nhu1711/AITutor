package com.aitutor.modules.admin.service;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class MfaSecretCipher {
  private final String encodedKey;
  private final SecureRandom random = new SecureRandom();

  public MfaSecretCipher(@Value("${MFA_ENCRYPTION_KEY:}") String encodedKey) {
    this.encodedKey = encodedKey;
  }

  public String encrypt(String value) {
    try {
      byte[] iv = new byte[12];
      random.nextBytes(iv);
      Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
      cipher.init(Cipher.ENCRYPT_MODE, key(), new GCMParameterSpec(128, iv));
      byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
      return Base64.getEncoder().encodeToString(iv) + "." + Base64.getEncoder().encodeToString(encrypted);
    } catch (Exception error) {
      throw new IllegalStateException("MFA encryption unavailable", error);
    }
  }

  public String decrypt(String value) {
    try {
      String[] parts = value.split("\\.", 2);
      if (parts.length != 2) throw new IllegalArgumentException("Invalid encrypted MFA secret");
      Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
      cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.getDecoder().decode(parts[0])));
      return new String(cipher.doFinal(Base64.getDecoder().decode(parts[1])), StandardCharsets.UTF_8);
    } catch (Exception error) {
      throw new IllegalStateException("MFA encryption unavailable", error);
    }
  }

  private SecretKeySpec key() {
    byte[] decoded = Base64.getDecoder().decode(encodedKey);
    if (decoded.length != 32) throw new IllegalStateException("MFA_ENCRYPTION_KEY must be a base64 32-byte key");
    return new SecretKeySpec(decoded, "AES");
  }
}
