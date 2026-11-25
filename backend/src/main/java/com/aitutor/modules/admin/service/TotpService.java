package com.aitutor.modules.admin.service;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.Instant;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;

@Service
public class TotpService {
  private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  private final SecureRandom random = new SecureRandom();

  public String newSecret() {
    byte[] bytes = new byte[20];
    random.nextBytes(bytes);
    StringBuilder value = new StringBuilder();
    int buffer = 0;
    int bits = 0;
    for (byte current : bytes) {
      buffer = (buffer << 8) | (current & 0xff);
      bits += 8;
      while (bits >= 5) {
        value.append(BASE32.charAt((buffer >> (bits - 5)) & 31));
        bits -= 5;
      }
    }
    if (bits > 0) value.append(BASE32.charAt((buffer << (5 - bits)) & 31));
    return value.toString();
  }

  public long currentCounter() {
    return Instant.now().getEpochSecond() / 30;
  }

  public boolean matches(String secret, String code, long counter) {
    return matchingCounter(secret, code, counter) != null;
  }

  public Long matchingCounter(String secret, String code, long counter) {
    for (long candidate = counter - 1; candidate <= counter + 1; candidate++) {
      if (String.format("%06d", codeForCounter(secret, candidate)).equals(code)) return candidate;
    }
    return null;
  }

  int codeForCounter(String secret, long counter) {
    try {
      Mac mac = Mac.getInstance("HmacSHA1");
      mac.init(new SecretKeySpec(decodeBase32(secret), "HmacSHA1"));
      byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(counter).array());
      int offset = hash[hash.length - 1] & 0x0f;
      int value = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
          | ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
      return value % 1_000_000;
    } catch (GeneralSecurityException exception) {
      throw new IllegalStateException("MFA service unavailable", exception);
    }
  }

  private byte[] decodeBase32(String value) {
    ByteBuffer output = ByteBuffer.allocate(value.length() * 5 / 8);
    int buffer = 0;
    int bits = 0;
    for (char character : value.toUpperCase().toCharArray()) {
      int index = BASE32.indexOf(character);
      if (index < 0) throw new IllegalArgumentException("Invalid MFA secret");
      buffer = (buffer << 5) | index;
      bits += 5;
      if (bits >= 8) {
        output.put((byte) (buffer >> (bits - 8)));
        bits -= 8;
      }
    }
    return java.util.Arrays.copyOf(output.array(), output.position());
  }
}
