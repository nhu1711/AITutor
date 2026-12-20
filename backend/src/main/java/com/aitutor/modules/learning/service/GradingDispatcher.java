package com.aitutor.modules.learning.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/** Grades only against the server-loaded question version and private key. */
@Component
public class GradingDispatcher {
  public enum Failure { INVALID_SUBMISSION, RECOGNITION_FAILURE, UNGRADABLE_RECOGNITION, UNSUPPORTED_CONFIGURATION }
  public static class GradingException extends IllegalArgumentException {
    private final Failure failure;
    GradingException(Failure failure) { super("Câu trả lời hoặc cấu hình bài tập chưa hợp lệ."); this.failure = failure; }
    public Failure failure() { return failure; }
  }
  public record Result(boolean correct, int score, boolean directInteraction,
                       Map<String, Object> evidence, List<String> errorCodes) {
    public java.math.BigDecimal errorConfidence() {
      return "CLIENT_REPORTED_UNVERIFIED".equals(evidence.get("recognition"))
          ? new java.math.BigDecimal("0.500") : java.math.BigDecimal.ONE;
    }
  }

  private final Num01Grader legacy;
  private final Num01Evidence legacyEvidence;
  private final ObjectMapper json = new ObjectMapper();
  private static final List<String> WORDS = List.of("không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín", "mười", "mười một", "mười hai", "mười ba", "mười bốn", "mười lăm", "mười sáu", "mười bảy", "mười tám", "mười chín", "hai mươi");

  public GradingDispatcher(Num01Grader legacy, Num01Evidence legacyEvidence) {
    this.legacy = legacy;
    this.legacyEvidence = legacyEvidence;
  }

  public Result grade(Map<String, Object> question, Map<String, Object> key, JsonNode answer) {
    String type = type(question, answer);
    if (isLegacy(type)) {
      boolean correct = legacy.grade(question, key, answer);
      var observation = legacyEvidence.observe(question, answer);
      List<String> errors = "MULTIPLE_CHOICE".equals(type) && !correct
          ? numericChoiceErrors(question, key, answer) : observation.errorCodes();
      return new Result(correct, correct ? 1 : 0, observation.directInteraction(), observation.detail(), errors);
    }
    JsonNode q = json.valueToTree(question), k = json.valueToTree(key);
    validateNew(type, q, answer);
    validateKey(type, q, k);
    boolean correct = switch (type) {
      case "FILL_BLANK" -> integer(k, "value", 0, 100, true) == answer.path("value").intValue();
      case "MATCHING" -> pairs(k.path("pairs"), true).equals(pairs(answer.path("pairs"), false));
      case "SORTING" -> assignments(k.path("categoryByObjectId"), true).equals(assignments(answer.path("categoryByObjectId"), false));
      case "ORDERING" -> numbers(k.path("numbers"), true).equals(numbers(answer.path("numbers"), false));
      case "PLACE_VALUE" -> integer(k, "tens", 0, 10, true) == answer.path("tens").intValue()
          && integer(k, "units", 0, 9, true) == answer.path("units").intValue();
      case "OPS_ACTIVITY" -> gradeOperations(q, k, answer);
      case "SPEAK_NUMBER" -> integer(k, "value", 0, 20, true) == spoken(answer.path("transcript").textValue());
      case "WRITE_NUMBER" -> integer(k, "value", 0, 100, true) == Integer.parseInt(answer.path("recognizedValue").textValue());
      default -> throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    };
    var detail = new LinkedHashMap<String, Object>();
    detail.put("kind", type);
    if ("SPEAK_NUMBER".equals(type) || "WRITE_NUMBER".equals(type)) detail.put("recognition", "CLIENT_REPORTED_UNVERIFIED");
    return new Result(correct, correct ? 1 : 0, false, Map.copyOf(detail),
        correct ? List.of() : observedErrors(type, q, k, answer));
  }

  private List<String> observedErrors(String type, JsonNode question, JsonNode key, JsonNode answer) {
    return switch (type) {
      case "SPEAK_NUMBER" -> List.of(Math.abs(key.path("value").intValue()
          - spoken(answer.path("transcript").textValue())) == 1 ? "OFF_BY_ONE" : "SPOKEN_NUMBER_MISMATCH");
      case "WRITE_NUMBER" -> {
        int expected = key.path("value").intValue();
        int observed = Integer.parseInt(answer.path("recognizedValue").textValue());
        boolean reversed = expected >= 10 && expected <= 99 && observed >= 10 && observed <= 99
            && expected / 10 == observed % 10 && expected % 10 == observed / 10;
        yield List.of(reversed ? "DIGITS_REVERSED"
            : Math.abs(expected - observed) == 1 ? "OFF_BY_ONE" : "WRITTEN_NUMBER_MISMATCH");
      }
      case "FILL_BLANK" -> List.of(Math.abs(key.path("value").intValue() - answer.path("value").intValue()) == 1
          ? "OFF_BY_ONE" : "FILL_VALUE_MISMATCH");
      case "ORDERING" -> List.of("ORDER_WRONG_POSITION");
      case "PLACE_VALUE" -> List.of(answer.path("tens").intValue() == key.path("units").intValue()
          && answer.path("units").intValue() == key.path("tens").intValue()
          ? "PLACE_VALUE_SWAPPED" : "PLACE_VALUE_MISMATCH");
      case "OPS_ACTIVITY" -> {
        boolean wrongResult = "CHOICE".equals(question.path("operations").path("mode").asText())
            ? !key.path("optionId").asText().equals(question.path("options").get(answer.path("value").intValue()).path("id").asText())
            : answer.path("value").intValue() != key.path("value").intValue();
        yield List.of(wrongResult ? "OPERATION_RESULT_WRONG" : "OPERATION_MODEL_MISMATCH");
      }
      case "MATCHING" -> List.of("MATCHING_PAIR_MISMATCH");
      case "SORTING" -> List.of("SORTING_CATEGORY_MISMATCH");
      default -> List.of();
    };
  }

  private List<String> numericChoiceErrors(Map<String, Object> question, Map<String, Object> key, JsonNode answer) {
    JsonNode options = json.valueToTree(question).path("options");
    Integer chosen = numericOptionLabel(options, answer.path("optionId").asText());
    Integer expected = numericOptionLabel(options, String.valueOf(key.get("optionId")));
    if (chosen == null || expected == null) return List.of();
    return List.of(Math.abs(chosen - expected) == 1 ? "OFF_BY_ONE" : "NUMBER_CHOICE_WRONG");
  }

  private Integer numericOptionLabel(JsonNode options, String optionId) {
    if (!options.isArray()) return null;
    for (JsonNode option : options) {
      if (!optionId.equals(option.path("id").asText())) continue;
      String label = option.path("label").asText().trim();
      if (!label.matches("(?:0|[1-9][0-9]{0,2})")) return null;
      return Integer.parseInt(label);
    }
    return null;
  }

  public void validateDraft(Map<String, Object> question, JsonNode answer) {
    String type = type(question, answer);
    if (isLegacy(type)) legacy.validateDraft(question, answer);
    else validateNew(type, json.valueToTree(question), answer);
  }

  private boolean isLegacy(String type) { return List.of("MULTIPLE_CHOICE", "TAP_TO_COUNT", "DRAG_DROP").contains(type); }
  private GradingException failure(Failure kind) { return new GradingException(kind); }
  private String type(Map<String, Object> question, JsonNode answer) {
    Object type = question.get("type");
    if (!(type instanceof String)) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    if (answer == null || !answer.isObject() || answer.toString().length() > 10000 || !type.equals(answer.path("type").asText()))
      throw failure(Failure.INVALID_SUBMISSION);
    return (String) type;
  }

  private void validateNew(String type, JsonNode q, JsonNode answer) {
    Set<String> allowed = new HashSet<>(List.of("type"));
    switch (type) {
      case "FILL_BLANK" -> { allowed.add("value"); integer(answer, "value", 0, 100, false); }
      case "ORDERING" -> {
        allowed.add("numbers");
        List<Integer> submitted = numbers(answer.path("numbers"), false);
        List<Integer> available = numbers(q.path("orderingNumbers"), true);
        var a = new ArrayList<>(available); var b = new ArrayList<>(submitted);
        a.sort(Integer::compareTo); b.sort(Integer::compareTo);
        if (!a.equals(b)) throw failure(Failure.INVALID_SUBMISSION);
      }
      case "PLACE_VALUE" -> {
        allowed.addAll(List.of("tens", "units"));
        int tens = integer(answer, "tens", 0, 10, false), units = integer(answer, "units", 0, 9, false);
        if (tens == 10 && units != 0) throw failure(Failure.INVALID_SUBMISSION);
      }
      case "OPS_ACTIVITY" -> {
        allowed.addAll(List.of("selectedIds", "cells", "position", "jumps", "value"));
        validateOperations(q, answer);
      }
      case "MATCHING" -> {
        allowed.add("pairs");
        var submitted = pairs(answer.path("pairs"), false);
        var left = matchingIds(q, true);
        var right = matchingIds(q, false);
        if (left.size() != right.size()) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
        if (submitted.size() != left.size() || !submitted.keySet().equals(left) || !new HashSet<>(submitted.values()).equals(right))
          throw failure(Failure.INVALID_SUBMISSION);
      }
      case "SORTING" -> {
        allowed.add("categoryByObjectId");
        var submitted = assignments(answer.path("categoryByObjectId"), false);
        var objects = ids(q, "objects", null, null); var categories = ids(q, "sortingCategories", null, null);
        if (!submitted.keySet().equals(objects) || !categories.containsAll(submitted.values())) throw failure(Failure.INVALID_SUBMISSION);
      }
      case "SPEAK_NUMBER" -> { allowed.addAll(List.of("transcript", "recognitionStatus")); recognitionStatus(answer); if (!answer.path("transcript").isTextual()) throw failure(Failure.UNGRADABLE_RECOGNITION); spoken(answer.path("transcript").textValue()); }
      case "WRITE_NUMBER" -> {
        allowed.addAll(List.of("recognizedValue", "recognitionStatus")); recognitionStatus(answer);
        if (!answer.path("recognizedValue").isTextual() || !answer.path("recognizedValue").textValue().matches("(?:0|[1-9][0-9]?|100)")) throw failure(Failure.UNGRADABLE_RECOGNITION);
        if ("skill-num-03".equals(q.path("skillId").asText()) && Integer.parseInt(answer.path("recognizedValue").textValue()) > 10)
          throw failure(Failure.UNGRADABLE_RECOGNITION);
      }
      default -> throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    }
    answer.fieldNames().forEachRemaining(field -> { if (!allowed.contains(field)) throw failure(Failure.INVALID_SUBMISSION); });
  }

  private void recognitionStatus(JsonNode answer) {
    if (!answer.has("recognitionStatus")) return; // Existing frontend sends only an accepted result.
    JsonNode status = answer.get("recognitionStatus");
    if (!status.isTextual()) throw failure(Failure.INVALID_SUBMISSION);
    switch (status.textValue()) {
      case "RECOGNIZED" -> { }
      case "ERROR", "UNSUPPORTED", "PERMISSION_DENIED" -> throw failure(Failure.RECOGNITION_FAILURE);
      case "UNCERTAIN", "IDLE", "LISTENING", "PROCESSING" -> throw failure(Failure.UNGRADABLE_RECOGNITION);
      default -> throw failure(Failure.INVALID_SUBMISSION);
    }
  }

  private void validateKey(String type, JsonNode q, JsonNode key) {
    if ("OPS_ACTIVITY".equals(type)) {
      JsonNode config=q.path("operations");
      int left=integer(config,"left",0,10,true), right=integer(config,"right",0,10,true);
      String operator=config.path("operator").asText();
      int result="+".equals(operator) ? left+right : "-".equals(operator) ? left-right : -1;
      if(result<0 || result>10 || integer(key,"value",0,10,true)!=result) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
      if("CHOICE".equals(config.path("mode").asText()) &&
          (!key.path("optionId").isTextual() || !ids(q,"options",null,null).contains(key.path("optionId").asText())))
        throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    } else if ("MATCHING".equals(type)) {
      var correct = pairs(key.path("pairs"), true);
      var left = matchingIds(q, true);
      var right = matchingIds(q, false);
      if (!correct.keySet().equals(left) || !new HashSet<>(correct.values()).equals(right))
        throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    } else if ("SORTING".equals(type)) {
      var correct = assignments(key.path("categoryByObjectId"), true);
      if (!correct.keySet().equals(ids(q, "objects", null, null)) ||
          !ids(q, "sortingCategories", null, null).containsAll(correct.values()))
        throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    } else if ("ORDERING".equals(type)) {
      var original = new ArrayList<>(numbers(q.path("orderingNumbers"), true));
      var expected = numbers(key.path("numbers"), true);
      var sortedExpected = new ArrayList<>(expected);
      original.sort(Integer::compareTo); sortedExpected.sort(Integer::compareTo);
      if (!original.equals(sortedExpected)) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
      if (q.has("orderDirection")) {
        String direction = q.path("orderDirection").asText();
        if ("DESCENDING".equals(direction)) java.util.Collections.reverse(original);
        else if (!"ASCENDING".equals(direction)) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
        if (!original.equals(expected)) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
      }
    } else if ("PLACE_VALUE".equals(type)) {
      int tens = integer(key, "tens", 0, 10, true);
      int units = integer(key, "units", 0, 9, true);
      if (tens == 10 && units != 0) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    }
  }

  private void validateOperations(JsonNode q, JsonNode answer) {
    JsonNode config=q.path("operations"); String mode=config.path("mode").asText();
    if(!List.of("ADD_OBJECTS","REMOVE_OBJECTS","GROUP_SPLIT","TEN_FRAME","NUMBER_LINE","CALCULATE","CHOICE").contains(mode))
      throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    int left=integer(config,"left",0,10,true), right=integer(config,"right",0,10,true);
    int value=integer(answer,"value",0,"CHOICE".equals(mode) ? Math.max(0,q.path("options").size()-1) : 10,false);
    if("CHOICE".equals(mode) && (!q.path("options").isArray() || q.path("options").isEmpty() || value>=q.path("options").size()))
      throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    integer(answer,"position",0,10,false); integer(answer,"jumps",0,10,false);
    JsonNode cells=answer.path("cells"), selected=answer.path("selectedIds");
    if(!cells.isArray() || cells.size()!=10 || !selected.isArray()) throw failure(Failure.INVALID_SUBMISSION);
    for(JsonNode cell:cells) if(!cell.isNull() && !(cell.isTextual() && List.of("A","B").contains(cell.textValue()))) throw failure(Failure.INVALID_SUBMISSION);
    int available="ADD_OBJECTS".equals(mode) ? right : left;
    Set<String> ids=new HashSet<>();
    for(JsonNode item:selected) {
      if(!item.isTextual() || !item.textValue().matches("item-(?:[1-9]|10)") ||
          Integer.parseInt(item.textValue().substring(5))>available || !ids.add(item.textValue()))
        throw failure(Failure.INVALID_SUBMISSION);
    }
  }

  private boolean gradeOperations(JsonNode q, JsonNode key, JsonNode answer) {
    JsonNode config=q.path("operations"); String mode=config.path("mode").asText();
    if("CHOICE".equals(mode)) return key.path("optionId").asText().equals(q.path("options").get(answer.path("value").intValue()).path("id").asText());
    if(answer.path("value").intValue()!=key.path("value").intValue()) return false;
    if(List.of("ADD_OBJECTS","REMOVE_OBJECTS","GROUP_SPLIT").contains(mode)) return answer.path("selectedIds").size()==config.path("right").intValue();
    if("NUMBER_LINE".equals(mode)) return answer.path("jumps").intValue()==config.path("right").intValue() && answer.path("position").intValue()==key.path("value").intValue();
    if("TEN_FRAME".equals(mode)) {
      int a=0,b=0; for(JsonNode cell:answer.path("cells")) { if("A".equals(cell.asText())) a++; if("B".equals(cell.asText())) b++; }
      return a==config.path("left").intValue() && b==config.path("right").intValue();
    }
    return true;
  }

  private int spoken(String value) {
    if (value == null || value.length() > 100) throw failure(Failure.UNGRADABLE_RECOGNITION);
    String text = Normalizer.normalize(value, Normalizer.Form.NFC).toLowerCase(Locale.forLanguageTag("vi-VN"))
        .trim().replaceAll("^[\\s.,!?;:]+|[\\s.,!?;:]+$", "").replaceAll("\\s+", " ");
    int index = WORDS.indexOf(text);
    if (index >= 0) return index;
    if ("mười năm".equals(text)) return 15;
    if (text.matches("(?:[0-9]|1[0-9]|20)")) return Integer.parseInt(text);
    throw failure(Failure.UNGRADABLE_RECOGNITION);
  }

  private int integer(JsonNode node, String field, int min, int max, boolean config) {
    JsonNode value = node.path(field);
    if (!value.isIntegralNumber() || !value.canConvertToInt() || value.intValue() < min || value.intValue() > max)
      throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION);
    return value.intValue();
  }
  private List<Integer> numbers(JsonNode node, boolean config) {
    if (!node.isArray() || node.isEmpty() || node.size() > 4) throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION);
    var result = new ArrayList<Integer>();
    for (JsonNode item : node) {
      if (!item.isIntegralNumber() || !item.canConvertToInt() || item.intValue() < 0 || item.intValue() > 100)
        throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION);
      result.add(item.intValue());
    }
    return result;
  }
  private Set<String> matchingIds(JsonNode question, boolean left) {
    String publicField = left ? "matchingLeftCards" : "matchingRightCards";
    String legacyField = left ? "leftCards" : "rightCards";
    return ids(question, question.has(publicField) ? publicField : legacyField, "matchingPairs", left ? "leftId" : "rightId");
  }

  private Set<String> ids(JsonNode q, String field, String fallback, String fallbackId) {
    JsonNode entries = q.path(field); String idField = "id";
    if (!entries.isArray() && fallback != null) { entries = q.path(fallback); idField = fallbackId; }
    if (!entries.isArray() || entries.isEmpty() || entries.size() > 100) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    Set<String> ids = new HashSet<>();
    for (JsonNode item : entries) if (!item.path(idField).isTextual() || !ids.add(item.path(idField).textValue())) throw failure(Failure.UNSUPPORTED_CONFIGURATION);
    return ids;
  }
  private Map<String, String> pairs(JsonNode node, boolean config) {
    if (!node.isArray() || node.isEmpty() || node.size() > 100) throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION);
    Map<String, String> result = new LinkedHashMap<>(); Set<String> right = new HashSet<>();
    for (JsonNode pair : node) {
      if (!pair.isObject() || pair.size() != 2 || !pair.path("leftId").isTextual() || !pair.path("rightId").isTextual()) throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION);
      String l = pair.path("leftId").textValue(), r = pair.path("rightId").textValue();
      if (result.putIfAbsent(l, r) != null || !right.add(r)) throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION);
    }
    return result;
  }
  private Map<String, String> assignments(JsonNode node, boolean config) {
    if (!node.isObject() || node.isEmpty() || node.size() > 100) throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION);
    Map<String, String> result = new LinkedHashMap<>();
    node.fields().forEachRemaining(entry -> { if (!entry.getValue().isTextual()) throw failure(config ? Failure.UNSUPPORTED_CONFIGURATION : Failure.INVALID_SUBMISSION); result.put(entry.getKey(), entry.getValue().textValue()); });
    return result;
  }
}
