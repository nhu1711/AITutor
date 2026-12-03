package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class OpsMasteryPoliciesTest {
  @Test void provisionalThresholdRequiresFiveQuestionsAndTwoRepresentations() {
    var p=new OpsMasteryPolicies();
    for(var policy:List.of(p.ops01Policy(),p.ops02Policy(),p.ops03Policy(),p.ops04Policy(),p.ops05Policy(),p.ops06Policy(),p.ops07Policy(),p.ops08Policy(),p.ops09Policy())) {
      assertEquals("MASTERED",policy.evaluate(new MasteryEvidenceSummary(5,5,4,0,2)));
      assertEquals("NEARLY_MASTERED",policy.evaluate(new MasteryEvidenceSummary(5,5,4,0,1)));
      assertEquals("NEARLY_MASTERED",policy.evaluate(new MasteryEvidenceSummary(5,5,3,0,2)));
      assertEquals("DEVELOPING",policy.evaluate(new MasteryEvidenceSummary(5,5,2,0,2)));
      assertThrows(IllegalArgumentException.class,() -> policy.evaluate(new MasteryEvidenceSummary(4,4,4,0,2)));
    }
  }
}
