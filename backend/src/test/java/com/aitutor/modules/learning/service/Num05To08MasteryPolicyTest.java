package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class Num05To08MasteryPolicyTest {
  @Test void fiveQuestionThresholdsAndEvidenceRemainSkillSpecific() {
    var policies=List.of(new Num05VersionedMasteryPolicy(),new Num06VersionedMasteryPolicy(),new Num07VersionedMasteryPolicy(),new Num08VersionedMasteryPolicy());
    for (var policy:policies) {
      assertEquals("MASTERED", policy.evaluate(new MasteryEvidenceSummary(5,5,4,1,2)));
      assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(5,5,3,0,2)));
      assertEquals("DEVELOPING", policy.evaluate(new MasteryEvidenceSummary(5,5,2,0,2)));
      assertThrows(IllegalArgumentException.class, () -> policy.evaluate(new MasteryEvidenceSummary(4,4,4,1,2)));
    }
    assertEquals("NEARLY_MASTERED", policies.get(0).evaluate(new MasteryEvidenceSummary(5,5,4,0,2)));
    assertEquals("NEARLY_MASTERED", policies.get(2).evaluate(new MasteryEvidenceSummary(5,5,4,0,1)));
    assertEquals("NEARLY_MASTERED", policies.get(3).evaluate(new MasteryEvidenceSummary(5,5,4,0,2)));
  }
}
