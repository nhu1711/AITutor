package com.aitutor.modules.learning.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class MasteryPolicyRegistry {
  private record Key(String skill, String version) {}
  public record Evaluation(String policyId, String policyVersion, String level, MasteryEvidenceSummary evidence) {}
  private final Map<Key, MasteryPolicy> policies;
  public MasteryPolicyRegistry(List<MasteryPolicy> policies) {
    var entries = new HashMap<Key, MasteryPolicy>();
    for (var policy : policies)
      if (entries.putIfAbsent(new Key(policy.skillCode(), policy.version()), policy) != null)
        throw new IllegalStateException("Duplicate mastery policy");
    this.policies = Map.copyOf(entries);
  }
  public Evaluation evaluate(String skill, String version, MasteryEvidenceSummary evidence) {
    var policy = policies.get(new Key(skill, version));
    if (policy == null) throw new IllegalStateException("Chính sách kiểm tra chưa được hỗ trợ.");
    return new Evaluation(policy.skillCode(), policy.version(), policy.evaluate(evidence), evidence);
  }
}
