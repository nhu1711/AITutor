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
  public static String defaultVersionForSkill(String skillCode) {
    if (skillCode == null || skillCode.isBlank()) return "";
    if ("NUM-12".equals(skillCode) || "NUM-13".equals(skillCode))
      return skillCode.toLowerCase(java.util.Locale.ROOT).replace("-", "") + "-v2";
    return skillCode.toLowerCase(java.util.Locale.ROOT).replace("-", "") + "-v1";
  }

  public boolean supports(String skill, String version) {
    return policies.containsKey(new Key(skill, version));
  }

  public Evaluation evaluate(String skill, String version, MasteryEvidenceSummary evidence) {
    var policy = policies.get(new Key(skill, version));
    if (policy == null) throw new IllegalStateException("Chính sách kiểm tra chưa được hỗ trợ.");
    return new Evaluation(policy.skillCode(), policy.version(), policy.evaluate(evidence), evidence);
  }
}
