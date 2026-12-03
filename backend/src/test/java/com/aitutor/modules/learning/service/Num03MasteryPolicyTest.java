package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.Test;

class Num03MasteryPolicyTest {
  @Test void appliesElevenQuestionThresholdsWithoutClaimingVerifiedHandwriting() {
    var policy = new Num03VersionedMasteryPolicy();
    assertEquals("MASTERED", policy.evaluate(new MasteryEvidenceSummary(11,11,10,0,11)));
    assertEquals("MASTERED", policy.evaluate(new MasteryEvidenceSummary(11,11,11,0,11)));
    assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(11,11,8,0,11)));
    assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(11,11,9,0,11)));
    assertEquals("DEVELOPING", policy.evaluate(new MasteryEvidenceSummary(11,11,7,0,11)));
    assertThrows(IllegalArgumentException.class, () -> policy.evaluate(new MasteryEvidenceSummary(5,5,5,0,1)));
  }
}
