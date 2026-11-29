package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class Num01MasteryPolicyTest {
  private final Num01MasteryPolicy policy = new Num01MasteryPolicy();

  @Test
  void confirmsMasteryOnlyFromCompleteVariedIndependentEvidence() {
    assertEquals("MASTERED", policy.evaluate(4, 5, 2, 2));
    assertEquals("NEARLY_MASTERED", policy.evaluate(4, 4, 2, 2));
    assertEquals("NEARLY_MASTERED", policy.evaluate(4, 5, 1, 2));
    assertEquals("NEARLY_MASTERED", policy.evaluate(4, 5, 2, 1));
    assertEquals("DEVELOPING", policy.evaluate(2, 5, 2, 2));
  }
}
