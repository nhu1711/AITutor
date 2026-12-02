package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class Num01GraderTest {
  private final Num01Grader grader = new Num01Grader();
  private final ObjectMapper json = new ObjectMapper();

  @Test
  void gradesAllThreeNum01Interactions() throws Exception {
    var objects = List.of(Map.<String, Object>of("id", "a"), Map.<String, Object>of("id", "b"));
    var choice = Map.<String, Object>of("type", "MULTIPLE_CHOICE", "options", List.of(Map.of("id", "one"), Map.of("id", "two")));
    assertTrue(grader.grade(choice, Map.of("optionId", "two"),
        json.readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"two\"}")));
    assertFalse(grader.grade(choice, Map.of("optionId", "two"),
        json.readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"one\"}")));
    assertTrue(grader.grade(Map.of("type", "TAP_TO_COUNT", "objects", objects, "options", List.of(Map.of("id", "two"))), Map.of("optionId", "two"),
        json.readTree("{\"type\":\"TAP_TO_COUNT\",\"optionId\":\"two\",\"objectIds\":[\"a\",\"b\"]}")));
    assertTrue(grader.grade(Map.of("type", "DRAG_DROP", "objects", objects), Map.of("count", 1),
        json.readTree("{\"type\":\"DRAG_DROP\",\"itemIds\":[\"b\"]}")));
  }

  @Test
  void rejectsInvalidOrRepeatedObjectIds() throws Exception {
    var question = Map.<String, Object>of("type", "DRAG_DROP", "objects", List.of(Map.of("id", "a")));
    assertThrows(IllegalArgumentException.class, () -> grader.grade(question, Map.of("count", 1),
        json.readTree("{\"type\":\"DRAG_DROP\",\"itemIds\":[\"a\",\"a\"]}")));
    assertThrows(IllegalArgumentException.class, () -> grader.grade(question, Map.of("count", 1),
        json.readTree("{\"type\":\"DRAG_DROP\",\"itemIds\":[\"foreign\"]}")));
    assertThrows(IllegalArgumentException.class, () -> grader.grade(question, Map.of("count", 1),
        json.readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"a\"}")));
    assertThrows(IllegalArgumentException.class, () -> grader.grade(
        Map.of("type", "MULTIPLE_CHOICE", "options", List.of(Map.of("id", "one"))),
        Map.of("optionId", "one"),
        json.readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"foreign\"}")));
  }

  @Test
  void preservesWrongAndMalformedNum01Answers() throws Exception {
    var objects = List.of(Map.<String, Object>of("id", "a"), Map.<String, Object>of("id", "b"));
    var tap = Map.<String, Object>of("type", "TAP_TO_COUNT", "objects", objects,
        "options", List.of(Map.of("id", "one"), Map.of("id", "two")));
    assertFalse(grader.grade(tap, Map.of("optionId", "two"), json.readTree("{\"type\":\"TAP_TO_COUNT\",\"optionId\":\"one\",\"objectIds\":[\"a\",\"b\"]}")));
    assertFalse(grader.grade(tap, Map.of("optionId", "two"), json.readTree("{\"type\":\"TAP_TO_COUNT\",\"optionId\":\"two\",\"objectIds\":[\"a\"]}")));
    assertFalse(grader.grade(Map.of("type", "DRAG_DROP", "objects", objects), Map.of("count", 2), json.readTree("{\"type\":\"DRAG_DROP\",\"itemIds\":[\"a\"]}")));
    assertThrows(IllegalArgumentException.class, () -> grader.grade(tap, Map.of("optionId", "two"), json.readTree("{\"type\":\"TAP_TO_COUNT\",\"optionId\":\"two\"}")));
    assertThrows(IllegalArgumentException.class, () -> grader.grade(tap, Map.of("optionId", "two"), json.readTree("{\"type\":\"TAP_TO_COUNT\",\"optionId\":\"two\",\"objectIds\":[\"a\",\"a\"]}")));
    assertThrows(IllegalArgumentException.class, () -> grader.grade(tap, Map.of("optionId", "two"), json.readTree("null")));
  }
}
