package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class Num04MasteryPolicyTest {
  private final Num04VersionedMasteryPolicy policy = new Num04VersionedMasteryPolicy();
  @Test void evaluatesFiveQuestionsAcrossRepresentations() {
    assertEquals("MASTERED", policy.evaluate(new MasteryEvidenceSummary(5,5,4,0,2)));
    assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(5,5,4,0,1)));
    assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(5,5,3,0,2)));
    assertEquals("DEVELOPING", policy.evaluate(new MasteryEvidenceSummary(5,5,2,0,2)));
    assertThrows(IllegalArgumentException.class, () -> policy.evaluate(new MasteryEvidenceSummary(4,4,4,0,2)));
  }
}
