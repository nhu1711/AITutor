package com.aitutor.common;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.teacher.service.SimilarAssignmentException;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {
  @ExceptionHandler(AccountAccessDeniedException.class)
  @ResponseStatus(HttpStatus.FORBIDDEN)
  Map<String, Object> forbidden(AccountAccessDeniedException error) {
    return Map.of(
        "timestamp", Instant.now().toString(), "status", 403, "message", error.getMessage());
  }

  @ExceptionHandler(AuthenticationRequiredException.class)
  @ResponseStatus(HttpStatus.UNAUTHORIZED)
  Map<String, Object> unauthorized(AuthenticationRequiredException error) {
    return Map.of(
        "timestamp", Instant.now().toString(), "status", 401, "message", error.getMessage());
  }

  @ExceptionHandler(IllegalArgumentException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  Map<String, Object> badRequest(IllegalArgumentException error) {
    return Map.of(
        "timestamp", Instant.now().toString(), "status", 400, "message", error.getMessage());
  }

  @ExceptionHandler(SimilarAssignmentException.class)
  @ResponseStatus(HttpStatus.CONFLICT)
  Map<String, Object> similarAssignment(SimilarAssignmentException error) {
    return Map.of("timestamp", Instant.now().toString(), "status", 409,
        "code", "SIMILAR_ASSIGNMENT", "message", error.getMessage());
  }
}
