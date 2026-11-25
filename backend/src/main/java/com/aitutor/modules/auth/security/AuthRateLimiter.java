package com.aitutor.modules.auth.security;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

@Component
public class AuthRateLimiter {
  private final ConcurrentHashMap<String, Deque<Instant>> attempts = new ConcurrentHashMap<>();

  public void check(String action, String clientKey, int limit, int windowSeconds) {
    String key = action + ":" + clientKey;
    Deque<Instant> bucket = attempts.computeIfAbsent(key, ignored -> new ArrayDeque<>());
    synchronized (bucket) {
      Instant threshold = Instant.now().minusSeconds(windowSeconds);
      while (!bucket.isEmpty() && bucket.peekFirst().isBefore(threshold)) {
        bucket.removeFirst();
      }
      if (bucket.size() >= limit) {
        throw new IllegalArgumentException("Too many requests. Please try again later.");
      }
      bucket.addLast(Instant.now());
    }
  }
}
