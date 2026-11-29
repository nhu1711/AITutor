package com.aitutor.modules.learning.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class Num01Grader {
  public boolean grade(Map<String, Object> question, Map<String, Object> key, JsonNode answer) {
    if (answer == null || !answer.isObject() || !question.get("type").equals(answer.path("type").asText())
        || answer.toString().length() > 10000)
      throw new IllegalArgumentException("Câu trả lời không phù hợp với bài tập.");
    String type = String.valueOf(question.get("type"));
    if ("MULTIPLE_CHOICE".equals(type)) {
      if (!answer.path("optionId").isTextual()) throw new IllegalArgumentException("Thiếu lựa chọn.");
      validateOption(question, answer.path("optionId").asText());
      return key.get("optionId").equals(answer.path("optionId").asText());
    }
    if (!"TAP_TO_COUNT".equals(type) && !"DRAG_DROP".equals(type))
      throw new IllegalArgumentException("Loại bài tập chưa được hỗ trợ.");
    String field = "TAP_TO_COUNT".equals(type) ? "objectIds" : "itemIds";
    var values = answer.path(field);
    if (!values.isArray() || ("TAP_TO_COUNT".equals(type) && !answer.path("optionId").isTextual()))
      throw new IllegalArgumentException("Thiếu dữ liệu đếm.");
    if ("TAP_TO_COUNT".equals(type)) validateOption(question, answer.path("optionId").asText());
    var valid = new HashSet<String>();
    for (var object : (List<Map<String, Object>>) question.get("objects")) valid.add(String.valueOf(object.get("id")));
    var selected = new HashSet<String>();
    for (JsonNode value : values) {
      if (!value.isTextual() || !valid.contains(value.asText()) || !selected.add(value.asText()))
        throw new IllegalArgumentException("Đồ vật được chọn chưa hợp lệ.");
    }
    if ("TAP_TO_COUNT".equals(type))
      return selected.size() == valid.size() && key.get("optionId").equals(answer.path("optionId").asText());
    return selected.size() == ((Number) key.get("count")).intValue();
  }

  private void validateOption(Map<String, Object> question, String optionId) {
    var options = (List<Map<String, Object>>) question.get("options");
    if (options == null || options.stream().noneMatch(option -> optionId.equals(option.get("id"))))
      throw new IllegalArgumentException("Lựa chọn không thuộc bài tập.");
  }

  public void validateDraft(Map<String, Object> question, JsonNode answer) {
    // Validate shape and object ownership without revealing correctness to the assessment client.
    grade(question, switch (String.valueOf(question.get("type"))) {
      case "MULTIPLE_CHOICE", "TAP_TO_COUNT" -> Map.of("optionId", "__draft__");
      case "DRAG_DROP" -> Map.of("count", -1);
      default -> Map.of();
    }, answer);
  }
}
