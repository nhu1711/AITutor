package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class Num09To16MasteryPoliciesTest {
  @Test void preservesThresholdsAndCapsUnverifiedSkills() {
    var config = new Num09To16MasteryPolicies();
    var policies = List.of(config.num09Policy(), config.num10Policy(), config.num11Policy(),
        config.num12Policy(), config.num13Policy(), config.num14Policy(), config.num15Policy(), config.num16Policy());
    for (var policy : policies) {
      boolean capped = policy.skillCode().equals("NUM-12") || policy.skillCode().equals("NUM-13");
      assertEquals(capped ? "NEARLY_MASTERED" : "MASTERED", policy.evaluate(new MasteryEvidenceSummary(5, 5, 5, 0, 2)));
      assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(5, 5, 4, 0, 1)));
      assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(5, 5, 3, 0, 2)));
      assertEquals("DEVELOPING", policy.evaluate(new MasteryEvidenceSummary(5, 5, 2, 0, 2)));
      assertThrows(IllegalArgumentException.class, () -> policy.evaluate(new MasteryEvidenceSummary(4, 4, 4, 0, 2)));
    }
  }
}
