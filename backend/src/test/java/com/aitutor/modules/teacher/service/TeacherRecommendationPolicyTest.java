package com.aitutor.modules.teacher.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

class TeacherRecommendationPolicyTest {
  private final TeacherRecommendationPolicy policy = new TeacherRecommendationPolicy();

  @Test
  void doesNotTreatEvidenceFromOneAttemptAsARepeatedSignal() {
    assertNull(policy.recommendationType("DEVELOPING", 1));
    assertEquals("REVIEW", policy.recommendationType("DEVELOPING", 2));
    assertNull(policy.recommendationType("MASTERED", 2));
    assertNull(policy.recommendationType("DEVELOPING", 0));
  }
}
