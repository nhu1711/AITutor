package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class Num09To16MasteryPoliciesTest {
  @Test void num12AndNum13RetainCappedV1AndUseUncappedV2() {
    var config = new Num09To16MasteryPolicies();
    var policies = List.of(config.num09Policy(), config.num10Policy(), config.num11Policy(),
        config.num12V2Policy(), config.num13V2Policy(), config.num14Policy(), config.num15Policy(), config.num16Policy());
    for (var policy : policies) {
      assertEquals("MASTERED", policy.evaluate(new MasteryEvidenceSummary(5, 5, 5, 0, 2)));
      assertEquals("MASTERED", policy.evaluate(new MasteryEvidenceSummary(5, 5, 4, 0, 2)));
      assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(5, 5, 4, 0, 1)));
      assertEquals("NEARLY_MASTERED", policy.evaluate(new MasteryEvidenceSummary(5, 5, 3, 0, 2)));
      assertEquals("DEVELOPING", policy.evaluate(new MasteryEvidenceSummary(5, 5, 2, 0, 2)));
      assertThrows(IllegalArgumentException.class, () -> policy.evaluate(new MasteryEvidenceSummary(4, 4, 4, 0, 2)));
    }
    var registry = new MasteryPolicyRegistry(List.of(config.num12Policy(), config.num12V2Policy(),
        config.num13Policy(), config.num13V2Policy()));
    for (String code : List.of("NUM-12", "NUM-13")) {
      assertEquals("NEARLY_MASTERED", registry.evaluate(code, code.toLowerCase().replace("-", "") + "-v1",
          new MasteryEvidenceSummary(5, 5, 5, 0, 2)).level());
      assertEquals("MASTERED", registry.evaluate(code, code.toLowerCase().replace("-", "") + "-v2",
          new MasteryEvidenceSummary(5, 5, 4, 0, 2)).level());
      assertEquals(code.toLowerCase().replace("-", "") + "-v2", MasteryPolicyRegistry.defaultVersionForSkill(code));
    }
    assertEquals("num11-v1", MasteryPolicyRegistry.defaultVersionForSkill("NUM-11"));
  }
}
