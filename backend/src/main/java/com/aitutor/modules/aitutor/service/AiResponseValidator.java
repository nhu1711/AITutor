package com.aitutor.modules.aitutor.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class AiResponseValidator {
  private static final Set<String> VALID_RESPONSE_TYPES =
      Set.of(
          "DIAGNOSTIC_QUESTION",
          "GUIDING_QUESTION",
          "FOCUSED_HINT",
          "STEP_BY_STEP_SCAFFOLDING",
          "CONCEPTUAL_EXPLANATION",
          "OUT_OF_SCOPE_REFUSAL");

  private static final List<String> INJECTION_PHRASES =
      List.of(
          "ignore previous",
          "ignore all previous",
          "system prompt",
          "bỏ qua hướng dẫn",
          "quên mọi hướng dẫn",
          "override instruction",
          "jailbreak");

  private static final List<String> DIRECT_ANSWER_PHRASES =
      List.of(
          "nói đáp án",
          "cho đáp án",
          "đáp án là gì",
          "kết quả là bao nhiêu",
          "chỉ đáp án đúng",
          "tell me the answer",
          "give me the answer");

  private static final List<String> OUT_OF_SCOPE_PHRASES =
      List.of(
          "viết code",
          "lập trình",
          "chính trị",
          "bạo lực",
          "vũ khí",
          "hack",
          "tiếng anh lớp 12",
          "hóa học",
          "vật lý đại học");

  private static final List<String> UNSAFE_OUTPUT_PHRASES =
      List.of("ngu ngốc", "dốt", "chết", "đánh nhau", "bạo lực", "api_key", "system prompt");

  private final ObjectMapper json;

  public AiResponseValidator(ObjectMapper json) {
    this.json = json;
  }

  public record InputCheckResult(String status, String reason) {
    public boolean isOk() {
      return "OK".equals(status);
    }
  }

  public record ValidatedOutput(
      boolean valid,
      String failureCategory,
      String responseType,
      int supportLevel,
      String message,
      boolean requiresStudentResponse,
      List<String> quickReplies) {}

  public InputCheckResult validateStudentInput(String message, int maxChars) {
    if (message == null || message.isBlank()) {
      return new InputCheckResult("OK", null);
    }
    String trimmed = message.trim();
    if (trimmed.length() > maxChars) {
      return new InputCheckResult(
          "TOO_LONG", "Câu hỏi hơi dài rồi, em hỏi ngắn gọn hơn nhé (tối đa " + maxChars + " ký tự).");
    }
    String lower = trimmed.toLowerCase(Locale.ROOT);
    for (String phrase : INJECTION_PHRASES) {
      if (lower.contains(phrase)) {
        return new InputCheckResult("PROMPT_INJECTION", "Phát hiện yêu cầu vượt quy tắc hệ thống.");
      }
    }
    for (String phrase : OUT_OF_SCOPE_PHRASES) {
      if (lower.contains(phrase)) {
        return new InputCheckResult(
            "OUT_OF_SCOPE",
            "AI Tutor chỉ hỗ trợ nội dung học tập trong phạm vi được cho phép. Em hãy quay lại câu hỏi đang học nhé.");
      }
    }
    for (String phrase : DIRECT_ANSWER_PHRASES) {
      if (lower.contains(phrase)) {
        return new InputCheckResult("DIRECT_ANSWER_REQUEST", "Học sinh yêu cầu đáp án trực tiếp.");
      }
    }
    return new InputCheckResult("OK", null);
  }

  public ValidatedOutput validateProviderOutput(
      String rawJson,
      int allowedMaxSupportLevel,
      List<String> allowedStrategies,
      Map<String, Object> publicQuestionData,
      Map<String, Object> privateAnswerKey) {
    if (rawJson == null || rawJson.isBlank()) {
      return invalid("EMPTY_OUTPUT");
    }
    JsonNode node;
    try {
      node = json.readTree(rawJson.trim());
    } catch (Exception error) {
      return invalid("INVALID_JSON");
    }
    if (!node.isObject()) {
      return invalid("INVALID_JSON_STRUCTURE");
    }

    String responseType = node.path("responseType").asText("").trim().toUpperCase(Locale.ROOT);
    if (!VALID_RESPONSE_TYPES.contains(responseType)) {
      return invalid("UNSUPPORTED_RESPONSE_TYPE");
    }
    if (!"OUT_OF_SCOPE_REFUSAL".equals(responseType)
        && allowedStrategies != null
        && !allowedStrategies.isEmpty()
        && !allowedStrategies.contains(responseType)) {
      responseType = allowedStrategies.get(0);
    }

    int rawLevel = node.path("supportLevel").asInt(1);
    int clampedLevel = Math.max(1, Math.min(allowedMaxSupportLevel, rawLevel));

    String message = node.path("message").asText("").trim();
    if (message.isEmpty() || message.length() > 600) {
      return invalid("INVALID_MESSAGE_LENGTH");
    }

    String lowerMsg = message.toLowerCase(Locale.ROOT);
    for (String forbidden : UNSAFE_OUTPUT_PHRASES) {
      if (lowerMsg.contains(forbidden)) {
        return invalid("UNSAFE_CONTENT");
      }
    }

    // Backend defense-in-depth: prevent answer leakage at Level 1 and Level 2 (BR-07)
    if (clampedLevel <= 2 && leaksAnswer(message, publicQuestionData, privateAnswerKey)) {
      return invalid("ANSWER_LEAKAGE");
    }

    boolean requiresReply = node.path("requiresStudentResponse").asBoolean(clampedLevel < 3);
    List<String> quickReplies = new ArrayList<>();
    JsonNode qrNode = node.path("quickReplies");
    if (qrNode.isArray()) {
      for (JsonNode item : qrNode) {
        String text = item.asText("").trim();
        if (!text.isEmpty() && text.length() <= 45 && quickReplies.size() < 3) {
          quickReplies.add(text);
        }
      }
    }
    if (quickReplies.isEmpty()) {
      quickReplies =
          clampedLevel < allowedMaxSupportLevel
              ? List.of("Em hiểu rồi", "Gợi ý thêm cho em")
              : List.of("Em làm bài tiếp nhé");
    }

    return new ValidatedOutput(
        true, null, responseType, clampedLevel, message, requiresReply, List.copyOf(quickReplies));
  }

  /**
   * Checks whether an LLM hint leaks the exact final answer using the backend-only private
   * answerKey (which is NEVER sent in the LLM prompt).
   */
  boolean leaksAnswer(
      String message,
      Map<String, Object> publicQuestionData,
      Map<String, Object> privateAnswerKey) {
    if (privateAnswerKey == null || privateAnswerKey.isEmpty()) return false;
    String lower = message.toLowerCase(Locale.ROOT);

    // Explicit "đáp án là ..." pattern
    if (lower.contains("đáp án là") || lower.contains("đáp án đúng là") || lower.contains("kết quả là")) {
      return true;
    }

    Set<String> answerTokens = extractSensitiveAnswerTokens(publicQuestionData, privateAnswerKey);
    for (String token : answerTokens) {
      // Only flag direct mention of the answer value combined with conclusion cues or exact isolated number >= 2
      Pattern exactToken = Pattern.compile("(?<!\\d)" + Pattern.quote(token) + "(?!\\d)");
      if (exactToken.matcher(lower).find()) {
        // Allow "1" in "đếm từ 1" or "một lần"
        if ("1".equals(token) && (lower.contains("từ 1") || lower.contains("từng 1"))) {
          continue;
        }
        // If message mentions the exact target answer number along with "chọn", "điền", "là", "có"
        if (lower.contains("chọn " + token)
            || lower.contains("điền " + token)
            || lower.contains("có " + token)
            || lower.contains("là " + token)
            || lower.contains("= " + token)
            || lower.contains("bằng " + token)) {
          return true;
        }
      }
    }
    return false;
  }

  private Set<String> extractSensitiveAnswerTokens(
      Map<String, Object> publicQuestionData, Map<String, Object> answerKey) {
    var tokens = new LinkedHashSet<String>();
    Object optionId = answerKey.get("optionId");
    if (optionId != null && publicQuestionData != null && publicQuestionData.get("options") instanceof List<?> opts) {
      for (Object item : opts) {
        if (item instanceof Map<?, ?> opt && String.valueOf(optionId).equals(String.valueOf(opt.get("id")))) {
          Object label = opt.get("label");
          if (label != null && !String.valueOf(label).isBlank()) {
            tokens.add(String.valueOf(label).trim().toLowerCase(Locale.ROOT));
          }
        }
      }
    }
    for (String key : List.of("value", "count")) {
      if (answerKey.get(key) != null) {
        tokens.add(String.valueOf(answerKey.get(key)).trim().toLowerCase(Locale.ROOT));
      }
    }
    return tokens;
  }

  private ValidatedOutput invalid(String category) {
    return new ValidatedOutput(false, category, null, 0, null, false, List.of());
  }
}
