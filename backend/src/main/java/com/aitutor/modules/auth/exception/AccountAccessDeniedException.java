package com.aitutor.modules.auth.exception;

public class AccountAccessDeniedException extends RuntimeException {
  public AccountAccessDeniedException(String message) {
    super(message);
  }
}
