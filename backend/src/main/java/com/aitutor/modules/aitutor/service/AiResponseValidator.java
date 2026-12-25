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
          "nói luôn đáp án",
          "nói thẳng đáp án",
          "cho đáp án",
          "cho em đáp án",
          "đáp án là gì",
          "đáp án là số mấy",
          "đáp án đúng là số mấy",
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
          "vật lý đại học",
          "kể chuyện",
          "kể cho em nghe",
          "truyện tranh",
          "siêu nhân",
          "chơi game",
          "xem phim");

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

  public enum StudentAnswerMatch {
    MATCHED_CORRECT,
    MENTIONED_WRONG,
    NONE
  }

  private static final Pattern NUMBER_MENTION = Pattern.compile("(?<!\\d)\\d{1,3}(?!\\d)");
  private static final Pattern COMPARISON_MENTION = Pattern.compile("([<>]=?|=)");

  public boolean studentMentionedAnswerAttempt(String message) {
    if (message == null || message.isBlank()) return false;
    String lower = message.trim().toLowerCase(Locale.ROOT);
    if (NUMBER_MENTION.matcher(lower).find()) return true;
    if (COMPARISON_MENTION.matcher(lower).find()) return true;
    String folded = foldVietnamese(lower);
    if (folded.contains("dem duoc")
        || folded.contains("ra ket qua")
        || folded.contains("dung khong")
        || folded.contains("phai khong")
        || folded.contains("bang may")
        || folded.contains("duoc may")
        || folded.contains("lon hon")
        || folded.contains("be hon")
        || folded.contains("nho hon")
        || folded.contains("bang nhau")) {
      return true;
    }
    return !extractStudentMentionedNumbers(folded).isEmpty();
  }

  /**
   * Evaluates whether the student's chat message already states the exercise's final answer
   * (supporting digits, Vietnamese number words 0..100, and comparison symbols) using the
   * backend-only privateAnswerKey.
   */
  public StudentAnswerMatch evaluateStudentChatAnswer(
      String studentMsg,
      Map<String, Object> publicQuestionData,
      Map<String, Object> privateAnswerKey) {
    if (studentMsg == null || studentMsg.isBlank() || privateAnswerKey == null || privateAnswerKey.isEmpty()) {
      return StudentAnswerMatch.NONE;
    }
    String folded = foldVietnamese(studentMsg.trim());
    // If student says they don't know or are asking for help, never treat as an answer attempt.
    if (folded.contains("khong biet")
        || folded.contains("ko biet")
        || folded.contains("chua hieu")
        || folded.contains("khong hieu")
        || folded.contains("goi y")) {
      return StudentAnswerMatch.NONE;
    }

    Set<String> answerTokens = extractSensitiveAnswerTokens(publicQuestionData, privateAnswerKey);
    if (answerTokens.isEmpty()) {
      return studentMentionedAnswerAttempt(studentMsg)
          ? StudentAnswerMatch.MENTIONED_WRONG
          : StudentAnswerMatch.NONE;
    }

    // 1. Check comparison answers (<, >, =)
    String studentCmp = extractComparisonSymbol(studentMsg, folded);
    if (studentCmp != null) {
      for (String token : answerTokens) {
        if (studentCmp.equals(token.trim())) {
          return StudentAnswerMatch.MATCHED_CORRECT;
        }
      }
      return StudentAnswerMatch.MENTIONED_WRONG;
    }

    // 2. Check numeric answers (digits or Vietnamese words)
    Set<Integer> mentionedNumbers = extractStudentMentionedNumbers(folded);
    if (!mentionedNumbers.isEmpty()) {
      // Only confirm when student gives a single clear candidate (or their final stated number)
      // to avoid confirming when they recite a counting sequence like "1 2 3 4 5".
      if (mentionedNumbers.size() == 1) {
        int candidate = mentionedNumbers.iterator().next();
        for (String token : answerTokens) {
          if (String.valueOf(candidate).equals(token.trim())) {
            return StudentAnswerMatch.MATCHED_CORRECT;
          }
        }
      }
      return StudentAnswerMatch.MENTIONED_WRONG;
    }

    return StudentAnswerMatch.NONE;
  }

  private String extractComparisonSymbol(String raw, String folded) {
    if (raw.contains(">") || folded.contains("lon hon") || folded.contains("nhieu hon")) return ">";
    if (raw.contains("<") || folded.contains("be hon") || folded.contains("nho hon") || folded.contains("it hon")) {
      return "<";
    }
    if (raw.contains("=") || folded.contains("bang nhau") || folded.contains("dau bang")) return "=";
    return null;
  }

  private Set<Integer> extractStudentMentionedNumbers(String folded) {
    var found = new LinkedHashSet<Integer>();
    var matcher = NUMBER_MENTION.matcher(folded);
    while (matcher.find()) {
      try {
        int val = Integer.parseInt(matcher.group());
        if (val >= 0 && val <= 100) found.add(val);
      } catch (NumberFormatException ignored) {
        // ignore
      }
    }
    if (!found.isEmpty()) return found;

    // Check Vietnamese words from longest/highest (100 down to 0) to avoid matching "mot" inside "muoi mot"
    for (int n = 100; n >= 0; n--) {
      for (String phrase : vietnameseNumberPhrases(n)) {
        Pattern p = Pattern.compile("(?<![\\p{L}\\d])" + Pattern.quote(phrase) + "(?![\\p{L}\\d])");
        if (p.matcher(folded).find()) {
          // Avoid false positive for "mot" in common phrases like "mot chut", "mot lan", "mot chut xiu"
          if (n == 1 && (folded.contains("mot chut") || folded.contains("mot lan") || folded.contains("mot xiu"))) {
            continue;
          }
          found.add(n);
          // Remove matched phrase so sub-words aren't double-counted
          folded = p.matcher(folded).replaceAll(" ");
          break;
        }
      }
    }
    return found;
  }

  private static List<String> vietnameseNumberPhrases(int n) {
    if (n == 0) return List.of("khong");
    if (n == 100) return List.of("mot tram", "tram");
    String[] units = {"khong", "mot", "hai", "ba", "bon", "nam", "sau", "bay", "tam", "chin"};
    if (n < 10) {
      if (n == 4) return List.of("bon", "tu");
      return List.of(units[n]);
    }
    if (n == 10) return List.of("muoi");
    if (n < 20) {
      int u = n % 10;
      if (u == 5) return List.of("muoi lam", "muoi nam");
      return List.of("muoi " + units[u]);
    }
    int t = n / 10;
    int u = n % 10;
    String tenPrefix = units[t] + " muoi";
    if (u == 0) return List.of(tenPrefix);
    if (u == 1) return List.of(tenPrefix + " mot");
    if (u == 4) return List.of(tenPrefix + " bon", tenPrefix + " tu");
    if (u == 5) return List.of(tenPrefix + " lam", tenPrefix + " nam");
    return List.of(tenPrefix + " " + units[u]);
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
      node = json.readTree(extractJsonPayload(rawJson));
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
    if (message.isEmpty() || message.length() > 1000) {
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
        if (!text.isEmpty()
            && text.length() <= 45
            && !looksLikeTutorVoiceQuickReply(text)
            && quickReplies.size() < 3) {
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
        if (!isCountingObjectsExercise(publicQuestionData)) yield null;
        int count = aidNode.path("count").asInt(0);
        if (count < 1 || count > 10 || answerTokens.contains(String.valueOf(count))) yield null;
        String item = normalizeVisualItem(aidNode.path("item").asText("apple"));
        yield new AiVisualAid(
            kind, item, count, null, null, null, null, null, null, null, null, null, safeCaption);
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
            kind, item, null, left, right, op, null, null, null, null, null, null, safeCaption);
      }
      case "COMPARE_GROUPS" -> {
        int left = aidNode.path("leftCount").asInt(0);
        int right = aidNode.path("rightCount").asInt(0);
        if (left < 1 || left > 8 || right < 1 || right > 8 || left == right) yield null;
        if (matchesComparisonExerciseNumbers(publicQuestionData, left, right)) yield null;
        String item = normalizeVisualItem(aidNode.path("item").asText("apple"));
        yield new AiVisualAid(
            kind, item, null, left, right, null, null, null, null, null, null, null, safeCaption);
      }
      case "NUMBER_SEQUENCE_EXAMPLE" -> {
        JsonNode seqNode = aidNode.path("sequence");
        if (!seqNode.isArray() || seqNode.size() < 3 || seqNode.size() > 5) yield null;
        List<Integer> seq = new ArrayList<>();
        int nullCount = 0;
        for (JsonNode item : seqNode) {
          if (item == null || item.isNull()) {
            seq.add(null);
            nullCount++;
          } else if (item.isInt()) {
            int val = item.asInt();
            if (val < 0 || val > 100) yield null;
            seq.add(val);
          } else {
            yield null;
          }
        }
        if (nullCount > 1) yield null;
        if (matchesExerciseSequence(publicQuestionData, seq)) yield null;
        yield new AiVisualAid(
            kind, null, null, null, null, null, null, null, null, null, null, seq, safeCaption);
      }
      case "TENS_UNITS" -> {
        int tens = aidNode.path("tens").asInt(-1);
        int ones = aidNode.path("ones").asInt(-1);
        if (tens < 0 || tens > 5 || ones < 0 || ones > 9 || (tens == 0 && ones == 0)) yield null;
        int total = tens * 10 + ones;
        if (answerTokens.contains(String.valueOf(total))) yield null;
        yield new AiVisualAid(
            kind, null, null, null, null, null, tens, ones, null, null, null, null, safeCaption);
      }
      default -> null;
    };
  }

  public static boolean isCountingObjectsExercise(Map<String, Object> publicQuestionData) {
    if (publicQuestionData == null || publicQuestionData.isEmpty()) return true;
    if (publicQuestionData.get("objects") instanceof List<?> objects && !objects.isEmpty()) {
      return true;
    }
    String type = String.valueOf(publicQuestionData.getOrDefault("type", "")).trim().toUpperCase(Locale.ROOT);
    if (type.contains("RECOGNITION")
        || type.contains("SPEAKING")
        || type.contains("WRITING")
        || type.contains("COMPARISON")
        || type.contains("ORDERING")
        || type.contains("SEQUENCE")
        || type.contains("MISSING")
        || type.contains("PLACE_VALUE")
        || type.contains("OPERATION")
        || type.contains("SORTING")) {
      return false;
    }
    if (publicQuestionData.get("displayedNumber") != null
        || publicQuestionData.get("comparisonNumbers") != null
        || publicQuestionData.get("numberSequence") != null
        || publicQuestionData.get("orderingNumbers") != null
        || publicQuestionData.get("operations") != null) {
      return false;
    }
    if (type.contains("COUNT")) {
      return true;
    }
    String instruction = foldVietnamese(String.valueOf(publicQuestionData.getOrDefault("instruction", "")));
    return (instruction.contains("dem") || instruction.contains("cham tung"))
        && (instruction.contains("bao nhieu")
            || instruction.contains("do vat")
            || instruction.contains("hinh")
            || instruction.contains("qua")
            || instruction.contains("so luong")
            || instruction.contains("ngoi sao"));
  }

  private static boolean looksLikeTutorVoiceQuickReply(String text) {
    String folded = foldVietnamese(text);
    return folded.contains("nha em")
        || folded.contains("em nhe")
        || folded.contains("em nha")
        || folded.contains("cung minh");
  }

  private boolean matchesComparisonExerciseNumbers(
      Map<String, Object> publicQuestionData, int left, int right) {
    if (publicQuestionData == null) return false;
    if (publicQuestionData.get("comparisonNumbers") instanceof List<?> cmp && cmp.size() == 2) {
      try {
        int a = Integer.parseInt(String.valueOf(cmp.get(0)).trim());
        int b = Integer.parseInt(String.valueOf(cmp.get(1)).trim());
        return (left == a && right == b) || (left == b && right == a);
      } catch (NumberFormatException ignored) {
        return false;
      }
    }
    return false;
  }

  private boolean matchesExerciseSequence(
      Map<String, Object> publicQuestionData, List<Integer> candidate) {
    if (publicQuestionData == null) return false;
    if (publicQuestionData.get("numberSequence") instanceof List<?> seq && !seq.isEmpty()) {
      List<Integer> existing = new ArrayList<>();
      for (Object item : seq) {
        if (item == null) {
          existing.add(null);
        } else {
          try {
            existing.add(Integer.parseInt(String.valueOf(item).trim()));
          } catch (NumberFormatException ignored) {
            return false;
          }
        }
      }
      return existing.equals(candidate);
    }
    return false;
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
        Pattern strictCueWithToken =
            Pattern.compile(
                "(?<![\\p{L}\\d])(?:chon|dien|co|=|bang)\\s+"
                    + Pattern.quote(foldedToken)
                    + "(?![\\p{L}\\d])");
        if (strictCueWithToken.matcher(folded).find()) {
          return true;
        }
        Pattern laWithToken =
            Pattern.compile(
                "(?<![\\p{L}\\d])la\\s+"
                    + Pattern.quote(foldedToken)
                    + "(?![\\p{L}\\d])");
        if (laWithToken.matcher(folded).find() && !continuesCountingPast(folded, foldedToken)) {
          return true;
        }
      }
      String viWord = NUMBER_WORDS_VI.get(foldedToken);
      if (viWord != null && !"mot".equals(viWord)) {
        Pattern strictCueWithWord =
            Pattern.compile(
                "(?<![\\p{L}\\d])(?:co|bang)\\s+"
                    + Pattern.quote(viWord)
                    + "(?![\\p{L}\\d])");
        if (strictCueWithWord.matcher(folded).find()) {
          return true;
        }
        Pattern laWithWord =
            Pattern.compile(
                "(?<![\\p{L}\\d])la\\s+"
                    + Pattern.quote(viWord)
                    + "(?![\\p{L}\\d])");
        if (laWithWord.matcher(folded).find() && !continuesCountingPast(folded, foldedToken)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Returns true when a numeric token appears inside a counting sequence that clearly continues
   * past that number (e.g., "1, 2, 3, 4, 5, 6, 7, 8, 9, 10"), so teaching the number order is not
   * falsely rejected as leaking the exercise's final answer.
   */
  private static boolean continuesCountingPast(String foldedMessage, String foldedToken) {
    try {
      int n = Integer.parseInt(foldedToken);
      int next = n + 1;
      String nextDigit = String.valueOf(next);
      Pattern nextDigitPattern =
          Pattern.compile("(?<![\\p{L}\\d])" + Pattern.quote(nextDigit) + "(?![\\p{L}\\d])");
      if (nextDigitPattern.matcher(foldedMessage).find()) {
        return true;
      }
      String nextWord = NUMBER_WORDS_VI.get(nextDigit);
      if (nextWord != null) {
        Pattern nextWordPattern =
            Pattern.compile("(?<![\\p{L}\\d])" + Pattern.quote(nextWord) + "(?![\\p{L}\\d])");
        if (nextWordPattern.matcher(foldedMessage).find()) {
          return true;
        }
      }
    } catch (NumberFormatException ignored) {
      return false;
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
    for (String key : List.of("value", "count", "operator", "symbol", "correctNumber")) {
      if (answerKey.get(key) != null) {
        tokens.add(String.valueOf(answerKey.get(key)).trim().toLowerCase(Locale.ROOT));
      }
    }
    return tokens;
  }

  static String extractJsonPayload(String rawJson) {
    String trimmed = rawJson == null ? "" : rawJson.trim();
    if (trimmed.startsWith("```")) {
      int firstNewline = trimmed.indexOf('\n');
      int lastFence = trimmed.lastIndexOf("```");
      if (firstNewline > 0 && lastFence > firstNewline) {
        trimmed = trimmed.substring(firstNewline + 1, lastFence).trim();
      }
    }
    if (!trimmed.startsWith("{")) {
      int firstBrace = trimmed.indexOf('{');
      int lastBrace = trimmed.lastIndexOf('}');
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        trimmed = trimmed.substring(firstBrace, lastBrace + 1).trim();
      }
    }
    return trimmed;
  }

  private ValidatedOutput invalid(String category) {
    return new ValidatedOutput(false, category, null, 0, null, false, List.of(), null);
  }
}
