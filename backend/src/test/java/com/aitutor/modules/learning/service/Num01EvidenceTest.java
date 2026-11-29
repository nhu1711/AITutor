package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class Num01EvidenceTest {
  private final Num01Evidence evidence = new Num01Evidence();
  private final ObjectMapper json = new ObjectMapper();

  @Test
  void doesNotDiagnoseAChoiceOnlyAnswer() throws Exception {
    var result = evidence.observe(Map.of("type", "MULTIPLE_CHOICE"),
        json.readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"count-2\"}"));
    assertFalse(result.directInteraction());
    assertTrue(result.errorCodes().isEmpty());
  }

  @Test
  void recordsOnlyObservableCountMismatches() throws Exception {
    var question = Map.<String, Object>of("type", "TAP_TO_COUNT",
        "objects", List.of(Map.of("id", "a"), Map.of("id", "b")),
        "options", List.of(Map.of("id", "count-2", "label", "2")));
    var result = evidence.observe(question,
        json.readTree("{\"type\":\"TAP_TO_COUNT\",\"objectIds\":[\"a\"],\"optionId\":\"count-2\"}"));
    assertTrue(result.directInteraction());
    assertEquals(List.of("OBJECT_SELECTION_INCOMPLETE", "QUANTITY_CHOICE_MISMATCH"), result.errorCodes());
    assertEquals(1, result.detail().get("selectedCount"));
  }

  @Test
  void recordsTheBasketCountWithoutGuessingWhyItIsWrong() throws Exception {
    var result = evidence.observe(Map.of("type", "DRAG_DROP", "targetCount", 4),
        json.readTree("{\"type\":\"DRAG_DROP\",\"itemIds\":[\"a\",\"b\"]}"));
    assertEquals(List.of("TARGET_COUNT_MISMATCH"), result.errorCodes());
    assertEquals(2, result.detail().get("selectedCount"));
  }
}
