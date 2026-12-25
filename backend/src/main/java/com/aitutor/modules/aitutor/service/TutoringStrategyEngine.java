package com.aitutor.modules.aitutor.service;

import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
public class TutoringStrategyEngine {
  public record StrategyDecision(int supportLevel, String strategy) {}

  public StrategyDecision decide(
      String requestType,
      int currentSupportLevel,
      int maxSupportLevel,
      List<String> allowedStrategies,
      int previousTries,
      List<String> recentErrorCodes) {
    return decide(
        requestType,
        currentSupportLevel,
        maxSupportLevel,
        allowedStrategies,
        previousTries,
        recentErrorCodes,
        null);
  }

  public StrategyDecision decide(
      String requestType,
      int currentSupportLevel,
      int maxSupportLevel,
      List<String> allowedStrategies,
      int previousTries,
      List<String> recentErrorCodes,
      String studentMessage) {
    int clampedMax = Math.max(1, Math.min(3, maxSupportLevel));
    int targetLevel;
    if ("NEXT_STEP".equals(requestType)) {
      targetLevel = Math.min(clampedMax, Math.max(1, currentSupportLevel + 1));
    } else if ("STUDENT_REPLY".equals(requestType)) {
      if (studentIndicatesStuck(studentMessage)) {
        targetLevel =
            currentSupportLevel == 0 ? 1 : Math.min(clampedMax, currentSupportLevel + 1);
      } else {
        targetLevel = Math.min(clampedMax, Math.max(1, currentSupportLevel));
      }
    } else {
      // HINT_REQUEST
      targetLevel =
          currentSupportLevel == 0 ? 1 : Math.min(clampedMax, currentSupportLevel + 1);
    }

    List<String> preferredOrder;
    if (targetLevel == 1) {
      if (recentErrorCodes != null && !recentErrorCodes.isEmpty()) {
        preferredOrder =
            List.of("DIAGNOSTIC_QUESTION", "GUIDING_QUESTION", "FOCUSED_HINT", "CONCEPTUAL_EXPLANATION");
      } else {
        preferredOrder =
            List.of("GUIDING_QUESTION", "DIAGNOSTIC_QUESTION", "FOCUSED_HINT", "CONCEPTUAL_EXPLANATION");
      }
    } else if (targetLevel == 2) {
      preferredOrder =
          previousTries >= 2
              ? List.of("FOCUSED_HINT", "CONCEPTUAL_EXPLANATION", "GUIDING_QUESTION")
              : List.of("FOCUSED_HINT", "GUIDING_QUESTION", "CONCEPTUAL_EXPLANATION");
    } else {
      preferredOrder =
          List.of(
              "STEP_BY_STEP_SCAFFOLDING",
              "CONCEPTUAL_EXPLANATION",
              "FOCUSED_HINT",
              "GUIDING_QUESTION");
    }

    String chosen =
        preferredOrder.stream()
            .filter(s -> allowedStrategies != null && allowedStrategies.contains(s))
            .findFirst()
            .orElseGet(
                () ->
                    allowedStrategies != null && !allowedStrategies.isEmpty()
                        ? allowedStrategies.get(0)
                        : "GUIDING_QUESTION");

    return new StrategyDecision(targetLevel, chosen);
  }

  private static boolean studentIndicatesStuck(String studentMessage) {
    if (studentMessage == null || studentMessage.isBlank()) return false;
    String lower = studentMessage.trim().toLowerCase(Locale.ROOT);
    return lower.contains("không biết")
        || lower.contains("ko biết")
        || lower.contains("chưa hiểu")
        || lower.contains("không hiểu")
        || lower.contains("làm mẫu")
        || lower.contains("từng bước")
        || lower.contains("ví dụ")
        || lower.contains("quên")
        || lower.contains("khó");
  }
}
