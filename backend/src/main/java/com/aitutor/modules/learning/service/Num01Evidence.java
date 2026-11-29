package com.aitutor.modules.learning.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class Num01Evidence {
  public record Observation(boolean directInteraction, Map<String, Object> detail, List<String> errorCodes) {}

  public Observation observe(Map<String, Object> question, JsonNode answer) {
    String type = String.valueOf(question.get("type"));
    if ("MULTIPLE_CHOICE".equals(type))
      return new Observation(false, Map.of("kind", "CHOICE_ONLY"), List.of());

    var detail = new LinkedHashMap<String, Object>();
    var errors = new ArrayList<String>();
    if ("TAP_TO_COUNT".equals(type)) {
      int selected = answer.path("objectIds").size();
      int target = ((List<?>) question.get("objects")).size();
      detail.put("kind", "TAP_TO_COUNT");
      detail.put("selectedCount", selected);
      detail.put("targetCount", target);
      if (selected < target) errors.add("OBJECT_SELECTION_INCOMPLETE");
      var options = (List<Map<String, Object>>) question.get("options");
      options.stream().filter(option -> answer.path("optionId").asText().equals(option.get("id")))
          .findFirst().ifPresent(option -> {
            try {
              int response = Integer.parseInt(String.valueOf(option.get("label")));
              detail.put("responseCount", response);
              if (response != selected) errors.add("QUANTITY_CHOICE_MISMATCH");
            } catch (NumberFormatException ignored) {
              // A nonnumeric label cannot establish a count mismatch.
            }
          });
      return new Observation(true, detail, List.copyOf(errors));
    }
    if ("DRAG_DROP".equals(type)) {
      int selected = answer.path("itemIds").size();
      int target = ((Number) question.get("targetCount")).intValue();
      detail.put("kind", "DRAG_DROP");
      detail.put("selectedCount", selected);
      detail.put("targetCount", target);
      if (selected != target) errors.add("TARGET_COUNT_MISMATCH");
      return new Observation(true, detail, List.copyOf(errors));
    }
    return new Observation(false, Map.of("kind", "UNSUPPORTED"), List.of());
  }
}
