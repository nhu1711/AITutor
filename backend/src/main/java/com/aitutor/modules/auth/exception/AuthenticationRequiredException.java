package com.aitutor.modules.auth.exception;

public class AuthenticationRequiredException extends RuntimeException {
  public AuthenticationRequiredException() {
    super("Not authenticated");
  }
}
