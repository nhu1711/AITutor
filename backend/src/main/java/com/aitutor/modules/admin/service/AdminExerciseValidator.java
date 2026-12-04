package com.aitutor.modules.admin.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class AdminExerciseValidator {
  public static final List<String> AUTHORABLE_TYPES =
      List.of(
          "MULTIPLE_CHOICE",
          "TAP_TO_COUNT",
          "DRAG_DROP",
          "FILL_BLANK",
          "ORDERING",
          "MATCHING",
          "SORTING",
          "PLACE_VALUE");

  private static final Set<String> PRIVATE_KEY_FIELDS =
      Set.of("answerKey", "answer_key", "correctOptionId", "correctAnswer", "correctValue");

  public String mapToDatabaseExerciseType(String interactionType) {
    return switch (interactionType) {
      case "MULTIPLE_CHOICE", "TAP_TO_COUNT" -> "MULTIPLE_CHOICE";
      case "DRAG_DROP" -> "DRAG_DROP";
      case "FILL_BLANK" -> "FILL_BLANK";
      case "ORDERING" -> "ORDERING";
      case "MATCHING" -> "MATCHING";
      case "SORTING" -> "SORTING";
      case "PLACE_VALUE" -> "GROUP_SPLIT";
      default -> throw new IllegalArgumentException(
          "Loại bài tập chưa hỗ trợ soạn thảo tự động: " + interactionType);
    };
  }

  public List<String> validate(
      String interactionType, Map<String, Object> questionData, Map<String, Object> answerKey) {
    var errors = new ArrayList<String>();
    if (questionData == null || questionData.isEmpty()) {
      errors.add("Thiếu dữ liệu đề bài (questionData).");
      return errors;
    }
    if (answerKey == null || answerKey.isEmpty()) {
      errors.add("Thiếu đáp án chấm điểm riêng (answerKey).");
      return errors;
    }
    for (String forbidden : PRIVATE_KEY_FIELDS) {
      if (questionData.containsKey(forbidden)) {
        errors.add("questionData không được chứa khóa đáp án riêng (" + forbidden + ").");
      }
    }
    String type =
        interactionType == null ? "" : interactionType.trim().toUpperCase(Locale.ROOT);
    if (!AUTHORABLE_TYPES.contains(type)) {
      errors.add("Loại tương tác chưa hỗ trợ kiểm định tự động: " + type);
      return errors;
    }
    String instruction = text(questionData.get("instruction"));
    if (instruction == null) {
      errors.add("Đề bài phải có hướng dẫn (instruction).");
    }

    switch (type) {
      case "MULTIPLE_CHOICE" -> validateMultipleChoice(questionData, answerKey, errors);
      case "TAP_TO_COUNT" -> validateTapToCount(questionData, answerKey, errors);
      case "DRAG_DROP" -> validateDragDrop(questionData, answerKey, errors);
      case "FILL_BLANK" -> validateFillBlank(answerKey, errors);
      case "ORDERING" -> validateOrdering(questionData, answerKey, errors);
      case "MATCHING" -> validateMatching(questionData, answerKey, errors);
      case "SORTING" -> validateSorting(questionData, answerKey, errors);
      case "PLACE_VALUE" -> validatePlaceValue(questionData, answerKey, errors);
      default -> errors.add("Loại bài tập không hợp lệ.");
    }
    return errors;
  }

  private void validateMultipleChoice(
      Map<String, Object> q, Map<String, Object> key, List<String> errors) {
    Set<String> optionIds = collectIds(q.get("options"), "options", 2, 10, errors);
    String correctId = text(key.get("optionId"));
    if (correctId == null || !optionIds.contains(correctId)) {
      errors.add("answerKey.optionId phải khớp với một lựa chọn trong options.");
    }
  }

  private void validateTapToCount(
      Map<String, Object> q, Map<String, Object> key, List<String> errors) {
    collectIds(q.get("objects"), "objects", 1, 20, errors);
    validateMultipleChoice(q, key, errors);
  }

  private void validateDragDrop(
      Map<String, Object> q, Map<String, Object> key, List<String> errors) {
    Set<String> objectIds = collectIds(q.get("objects"), "objects", 1, 20, errors);
    Integer targetCount = integer(q.get("targetCount"));
    Integer answerCount = integer(key.get("count"));
    if (targetCount == null || targetCount < 1 || targetCount > Math.max(1, objectIds.size())) {
      errors.add("questionData.targetCount phải nằm trong khoảng 1 đến số đồ vật hiện có.");
    }
    if (answerCount == null || !answerCount.equals(targetCount)) {
      errors.add("answerKey.count phải bằng questionData.targetCount.");
    }
  }

  private void validateFillBlank(Map<String, Object> key, List<String> errors) {
    Integer val = integer(key.get("value"));
    if (val == null || val < 0 || val > 100) {
      errors.add("answerKey.value phải là số nguyên từ 0 đến 100.");
    }
  }

  private void validateOrdering(
      Map<String, Object> q, Map<String, Object> key, List<String> errors) {
    List<Integer> source = intList(q.get("orderingNumbers"));
    List<Integer> expected = intList(key.get("numbers"));
    if (source == null || source.size() < 2 || source.size() > 4) {
      errors.add("questionData.orderingNumbers phải gồm 2 đến 4 số nguyên (0–100).");
      return;
    }
    String direction = text(q.get("orderDirection"));
    if (!"ASCENDING".equals(direction) && !"DESCENDING".equals(direction)) {
      errors.add("questionData.orderDirection phải là ASCENDING hoặc DESCENDING.");
      return;
    }
    var computed = new ArrayList<>(source);
    computed.sort(Integer::compareTo);
    if ("DESCENDING".equals(direction)) Collections.reverse(computed);
    if (expected == null || !computed.equals(expected)) {
      errors.add("answerKey.numbers phải khớp thứ tự đã sắp xếp theo orderDirection.");
    }
  }

  private void validateMatching(
      Map<String, Object> q, Map<String, Object> key, List<String> errors) {
    Set<String> leftIds = collectIds(q.get("matchingLeftCards"), "matchingLeftCards", 2, 10, errors);
    Set<String> rightIds =
        collectIds(q.get("matchingRightCards"), "matchingRightCards", 2, 10, errors);
    if (leftIds.size() != rightIds.size()) {
      errors.add("Số thẻ cột trái và cột phải trong bài nối cặp phải bằng nhau.");
      return;
    }
    if (!(key.get("pairs") instanceof List<?> rawPairs) || rawPairs.size() != leftIds.size()) {
      errors.add("answerKey.pairs phải nối đủ tất cả các cặp thẻ.");
      return;
    }
    var seenLeft = new HashSet<String>();
    var seenRight = new HashSet<String>();
    for (Object item : rawPairs) {
      if (!(item instanceof Map<?, ?> map)) {
        errors.add("Mỗi phần tử trong answerKey.pairs phải là cặp {leftId, rightId}.");
        return;
      }
      String l = text(map.get("leftId"));
      String r = text(map.get("rightId"));
      if (l == null || r == null || !leftIds.contains(l) || !rightIds.contains(r)) {
        errors.add("Cặp nối trong answerKey.pairs tham chiếu mã thẻ không tồn tại.");
        return;
      }
      if (!seenLeft.add(l) || !seenRight.add(r)) {
        errors.add("Các cặp nối trong answerKey.pairs không được trùng thẻ.");
        return;
      }
    }
  }

  private void validateSorting(
      Map<String, Object> q, Map<String, Object> key, List<String> errors) {
    Set<String> objectIds = collectIds(q.get("objects"), "objects", 2, 20, errors);
    Set<String> catIds = collectIds(q.get("sortingCategories"), "sortingCategories", 2, 6, errors);
    if (!(key.get("categoryByObjectId") instanceof Map<?, ?> rawMap)) {
      errors.add("Thiếu ánh xạ answerKey.categoryByObjectId.");
      return;
    }
    var mapped = new LinkedHashMap<String, String>();
    for (var entry : rawMap.entrySet()) {
      String objId = text(entry.getKey());
      String catId = text(entry.getValue());
      if (objId == null || catId == null || !catIds.contains(catId)) {
        errors.add("Ánh xạ phân loại chứa mã nhóm không hợp lệ.");
        return;
      }
      mapped.put(objId, catId);
    }
    if (!mapped.keySet().equals(objectIds)) {
      errors.add("answerKey.categoryByObjectId phải gán nhóm cho đầy đủ mọi đối tượng.");
    }
  }

  private void validatePlaceValue(
      Map<String, Object> q, Map<String, Object> key, List<String> errors) {
    String mode = text(q.get("placeValueMode"));
    if (!"READ".equals(mode) && !"BUILD".equals(mode)) {
      errors.add("questionData.placeValueMode phải là READ hoặc BUILD.");
    }
    Integer tens = integer(key.get("tens"));
    Integer units = integer(key.get("units"));
    if (tens == null || tens < 0 || tens > 10 || units == null || units < 0 || units > 9) {
      errors.add("answerKey.tens (0–10) và answerKey.units (0–9) không hợp lệ.");
      return;
    }
    if (tens == 10 && units != 0) {
      errors.add("Khi hàng chục là 10 (số 100), hàng đơn vị phải bằng 0.");
    }
  }

  private Set<String> collectIds(
      Object raw, String field, int min, int max, List<String> errors) {
    var ids = new HashSet<String>();
    if (!(raw instanceof List<?> list) || list.size() < min || list.size() > max) {
      errors.add("questionData." + field + " phải có từ " + min + " đến " + max + " mục.");
      return ids;
    }
    for (Object item : list) {
      if (!(item instanceof Map<?, ?> map)) {
        errors.add("Mục trong questionData." + field + " không đúng định dạng đối tượng.");
        return ids;
      }
      String id = text(map.get("id"));
      String label = text(map.get("label"));
      if (id == null || label == null) {
        errors.add("Mỗi mục trong questionData." + field + " phải có id và label.");
        return ids;
      }
      if (!ids.add(id)) {
        errors.add("Mã id trong questionData." + field + " bị trùng: " + id);
      }
    }
    return ids;
  }

  private List<Integer> intList(Object raw) {
    if (!(raw instanceof List<?> list)) return null;
    var out = new ArrayList<Integer>();
    for (Object item : list) {
      Integer n = integer(item);
      if (n == null || n < 0 || n > 100) return null;
      out.add(n);
    }
    return out;
  }

  private Integer integer(Object raw) {
    if (raw instanceof Integer i) return i;
    if (raw instanceof Long l && l >= Integer.MIN_VALUE && l <= Integer.MAX_VALUE) return l.intValue();
    if (raw instanceof Number n && Math.floor(n.doubleValue()) == n.doubleValue()) return n.intValue();
    return null;
  }

  private String text(Object raw) {
    if (!(raw instanceof String s)) return null;
    String trimmed = s.trim();
    return trimmed.isEmpty() ? null : trimmed;
  }
}
