package com.aitutor.modules.teacher.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

class TeacherRecommendationPolicyTest {
  private final TeacherRecommendationPolicy policy = new TeacherRecommendationPolicy();

  @Test
  void reviewsRepeatedErrorsOrCompletedDevelopingAssessment() {
    assertNull(policy.recommendationType("DEVELOPING", 1, false));
    assertEquals("REVIEW", policy.recommendationType("DEVELOPING", 2, false));
    assertEquals("REVIEW", policy.recommendationType("DEVELOPING", 0, true));
    assertEquals("REVIEW", policy.recommendationType("NEARLY_MASTERED", 2, true));
    assertNull(policy.recommendationType("NEARLY_MASTERED", 0, true));
    assertNull(policy.recommendationType("MASTERED", 2, true));
    assertNull(policy.recommendationType("DEVELOPING", 0, false));
  }
}
