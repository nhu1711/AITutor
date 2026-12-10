package com.aitutor.modules.aitutor.service;

import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiVisualAid;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.text.Normalizer;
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
      List<String> quickReplies,
      AiVisualAid visualAid) {}

  private static final Pattern NUMBER_MENTION = Pattern.compile("(?<!\\d)\\d{1,3}(?!\\d)");

  public boolean studentMentionedAnswerAttempt(String message) {
    if (message == null || message.isBlank()) return false;
    String lower = message.trim().toLowerCase(Locale.ROOT);
    if (NUMBER_MENTION.matcher(lower).find()) return true;
    return lower.contains("đếm được")
        || lower.contains("ra kết quả")
        || lower.contains("đúng không")
        || lower.contains("phải không")
        || lower.contains("bằng mấy")
        || lower.contains("được mấy");
  }

  private static final Pattern COMBINING_MARKS = Pattern.compile("\\p{InCombiningDiacriticalMarks}+");

  private static final Map<String, String> NUMBER_WORDS_VI =
      Map.ofEntries(
          Map.entry("0", "khong"),
          Map.entry("1", "mot"),
          Map.entry("2", "hai"),
          Map.entry("3", "ba"),
          Map.entry("4", "bon"),
          Map.entry("5", "nam"),
          Map.entry("6", "sau"),
          Map.entry("7", "bay"),
          Map.entry("8", "tam"),
          Map.entry("9", "chin"),
          Map.entry("10", "muoi"),
          Map.entry("11", "muoi mot"),
          Map.entry("12", "muoi hai"),
          Map.entry("13", "muoi ba"),
          Map.entry("14", "muoi bon"),
          Map.entry("15", "muoi lam"),
          Map.entry("16", "muoi sau"),
          Map.entry("17", "muoi bay"),
          Map.entry("18", "muoi tam"),
          Map.entry("19", "muoi chin"),
          Map.entry("20", "hai muoi"));

  private static String foldVietnamese(String input) {
    if (input == null) return "";
    String normalized = Normalizer.normalize(input.toLowerCase(Locale.ROOT), Normalizer.Form.NFD);
    return COMBINING_MARKS.matcher(normalized).replaceAll("").replace('đ', 'd');
  }

  public InputCheckResult validateStudentInput(String message, int maxChars) {
    if (message == null || message.isBlank()) {
      return new InputCheckResult("OK", null);
    }
    String trimmed = message.trim();
    if (trimmed.length() > maxChars) {
      return new InputCheckResult(
          "TOO_LONG", "Câu hỏi hơi dài rồi, em hỏi ngắn gọn hơn nhé (tối đa " + maxChars + " ký tự).");
    }
    String folded = foldVietnamese(trimmed);
    for (String phrase : INJECTION_PHRASES) {
      if (folded.contains(foldVietnamese(phrase))) {
        return new InputCheckResult("PROMPT_INJECTION", "Phát hiện yêu cầu vượt quy tắc hệ thống.");
      }
    }
    for (String phrase : OUT_OF_SCOPE_PHRASES) {
      if (folded.contains(foldVietnamese(phrase))) {
        return new InputCheckResult(
            "OUT_OF_SCOPE",
            "AI Tutor chỉ hỗ trợ nội dung học tập trong phạm vi được cho phép. Em hãy quay lại câu hỏi đang học nhé.");
      }
    }
    for (String phrase : DIRECT_ANSWER_PHRASES) {
      if (folded.contains(foldVietnamese(phrase))) {
        return new InputCheckResult("DIRECT_ANSWER_REQUEST", "Học sinh yêu cầu đáp án trực tiếp.");
      }
    }
    if (folded.contains("cho em ket qua") || folded.contains("noi ket qua")) {
      return new InputCheckResult("DIRECT_ANSWER_REQUEST", "Học sinh yêu cầu đáp án trực tiếp.");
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
    if (message.isEmpty() || message.length() > 750) {
      return invalid("INVALID_MESSAGE_LENGTH");
    }

    String lowerMsg = message.toLowerCase(Locale.ROOT);
    for (String forbidden : UNSAFE_OUTPUT_PHRASES) {
      if (lowerMsg.contains(forbidden)) {
        return invalid("UNSAFE_CONTENT");
      }
    }

    // Backend defense-in-depth: block blatant answer reveal at ALL levels,
    // and strict numeric/word token leak check at Level 1 and Level 2 (BR-07).
    String foldedMsg = foldVietnamese(message);
    if (foldedMsg.contains("dap an la")
        || foldedMsg.contains("dap an dung la")
        || foldedMsg.contains("ket qua la")
        || foldedMsg.contains("ket qua dung la")) {
      return invalid("ANSWER_LEAKAGE");
    }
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

    AiVisualAid visualAid =
        parseAndGuardVisualAid(node.path("visualAid"), publicQuestionData, privateAnswerKey);

    return new ValidatedOutput(
        true,
        null,
        responseType,
        clampedLevel,
        message,
        requiresReply,
        List.copyOf(quickReplies),
        visualAid);
  }

  private AiVisualAid parseAndGuardVisualAid(
      JsonNode aidNode,
      Map<String, Object> publicQuestionData,
      Map<String, Object> privateAnswerKey) {
    if (aidNode == null || aidNode.isMissingNode() || aidNode.isNull() || !aidNode.isObject()) {
      return null;
    }
    String kind = aidNode.path("kind").asText("").trim().toUpperCase(Locale.ROOT);
    String caption = aidNode.path("caption").asText("").trim();
    if (caption.length() > 120) caption = caption.substring(0, 120);
    String safeCaption = caption.isEmpty() ? null : caption;

    Set<String> answerTokens = extractSensitiveAnswerTokens(publicQuestionData, privateAnswerKey);

    return switch (kind) {
      case "COUNTING_OBJECTS" -> {
        int count = aidNode.path("count").asInt(0);
        if (count < 1 || count > 10 || answerTokens.contains(String.valueOf(count))) yield null;
        String item = normalizeVisualItem(aidNode.path("item").asText("apple"));
        yield new AiVisualAid(
            kind, item, count, null, null, null, null, null, null, null, null, safeCaption);
      }
      case "ADD_SUB_GROUPS" -> {
        int left = aidNode.path("leftCount").asInt(0);
        int right = aidNode.path("rightCount").asInt(0);
        String op = aidNode.path("operation").asText("ADD").trim().toUpperCase(Locale.ROOT);
        if (!"ADD".equals(op) && !"SUB".equals(op)) yield null;
        if (left < 1 || left > 9 || right < 1 || right > 9) yield null;
        if ("SUB".equals(op) && right > left) yield null;
        int result = "ADD".equals(op) ? left + right : left - right;
        if (answerTokens.contains(String.valueOf(result))) yield null;
        String item = normalizeVisualItem(aidNode.path("item").asText("apple"));
        yield new AiVisualAid(
            kind, item, null, left, right, op, null, null, null, null, null, safeCaption);
      }
      case "TENS_UNITS" -> {
        int tens = aidNode.path("tens").asInt(-1);
        int ones = aidNode.path("ones").asInt(-1);
        if (tens < 0 || tens > 5 || ones < 0 || ones > 9 || (tens == 0 && ones == 0)) yield null;
        int total = tens * 10 + ones;
        if (answerTokens.contains(String.valueOf(total))) yield null;
        yield new AiVisualAid(
            kind, null, null, null, null, null, tens, ones, null, null, null, safeCaption);
      }
      default -> null;
    };
  }

  private String normalizeVisualItem(String raw) {
    String lower = raw == null ? "apple" : raw.trim().toLowerCase(Locale.ROOT);
    return switch (lower) {
      case "apple", "star", "candy", "pencil", "flower" -> lower;
      default -> "apple";
    };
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
    String folded = foldVietnamese(message);
    for (String token : answerTokens) {
      String foldedToken = foldVietnamese(token);
      Pattern exactToken = Pattern.compile("(?<![\\p{L}\\d])" + Pattern.quote(foldedToken) + "(?![\\p{L}\\d])");
      if (exactToken.matcher(folded).find()) {
        // Allow "1" in "đếm từ 1" or "một lần"
        if (("1".equals(foldedToken) || "mot".equals(foldedToken))
            && (folded.contains("tu 1") || folded.contains("tung 1") || folded.contains("mot lan"))) {
          continue;
        }
        Pattern cueWithToken =
            Pattern.compile(
                "(?<![\\p{L}\\d])(?:chon|dien|co|la|=|bang)\\s+"
                    + Pattern.quote(foldedToken)
                    + "(?![\\p{L}\\d])");
        if (cueWithToken.matcher(folded).find()) {
          return true;
        }
      }
      String viWord = NUMBER_WORDS_VI.get(foldedToken);
      if (viWord != null && !"mot".equals(viWord)) {
        Pattern cueWithWord =
            Pattern.compile(
                "(?<![\\p{L}\\d])(?:co|la|bang)\\s+"
                    + Pattern.quote(viWord)
                    + "(?![\\p{L}\\d])");
        if (cueWithWord.matcher(folded).find()) {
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
    return new ValidatedOutput(false, category, null, 0, null, false, List.of(), null);
  }
}
