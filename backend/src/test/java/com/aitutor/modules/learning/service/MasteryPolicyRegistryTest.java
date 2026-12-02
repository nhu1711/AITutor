package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class MasteryPolicyRegistryTest {
  private final MasteryPolicyRegistry registry = new MasteryPolicyRegistry(
      List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy())));

  @Test void selectsOnlyTheExactPolicyAndPreservesThresholds() {
    assertEquals("MASTERED", registry.evaluate("NUM-01", "num01-v1", new MasteryEvidenceSummary(5,5,4,2,2)).level());
    assertEquals("NEARLY_MASTERED", registry.evaluate("NUM-01", "num01-v1", new MasteryEvidenceSummary(5,5,4,1,2)).level());
    assertEquals("NEARLY_MASTERED", registry.evaluate("NUM-01", "num01-v1", new MasteryEvidenceSummary(5,5,4,2,1)).level());
    assertEquals("DEVELOPING", registry.evaluate("NUM-01", "num01-v1", new MasteryEvidenceSummary(5,5,2,2,2)).level());
    assertEquals("num01-v1", registry.evaluate("NUM-01", "num01-v1", new MasteryEvidenceSummary(5,5,4,2,2)).policyVersion());
    assertThrows(IllegalStateException.class, () -> registry.evaluate("NUM-02", "num01-v1", new MasteryEvidenceSummary(5,5,4,2,2)));
    assertThrows(IllegalStateException.class, () -> registry.evaluate("NUM-01", "unknown", new MasteryEvidenceSummary(5,5,4,2,2)));
  }

  @Test void rejectsInvalidOrIncompleteEvidenceAndDuplicatePolicies() {
    assertThrows(IllegalArgumentException.class, () -> new MasteryEvidenceSummary(5,4,4,2,2));
    assertThrows(IllegalArgumentException.class, () -> new MasteryEvidenceSummary(5,5,1,2,2));
    var policy = new Num01VersionedMasteryPolicy(new Num01MasteryPolicy());
    assertThrows(IllegalStateException.class, () -> new MasteryPolicyRegistry(List.of(policy, policy)));
  }
}
