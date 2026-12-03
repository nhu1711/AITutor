package com.aitutor.modules.learning.service;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Provisional five-question policy; representation diversity counts presented questions. */
@Configuration
public class OpsMasteryPolicies {
  private MasteryPolicy policy(String code) {
    return new MasteryPolicy() {
      public String skillCode() { return code; }
      public String version() { return code.toLowerCase(java.util.Locale.ROOT).replace("-", "") + "-v1"; }
      public String evaluate(MasteryEvidenceSummary evidence) {
        if (evidence.questionCount()!=5) throw new IllegalArgumentException("Bài kiểm tra cần đủ 5 câu hợp lệ.");
        if (evidence.correctCount()>=4 && evidence.representationCount()>=2) return "MASTERED";
        return evidence.correctCount()>=3 ? "NEARLY_MASTERED" : "DEVELOPING";
      }
    };
  }
  @Bean public MasteryPolicy ops01Policy() { return policy("OPS-01"); }
  @Bean public MasteryPolicy ops02Policy() { return policy("OPS-02"); }
  @Bean public MasteryPolicy ops03Policy() { return policy("OPS-03"); }
  @Bean public MasteryPolicy ops04Policy() { return policy("OPS-04"); }
  @Bean public MasteryPolicy ops05Policy() { return policy("OPS-05"); }
  @Bean public MasteryPolicy ops06Policy() { return policy("OPS-06"); }
  @Bean public MasteryPolicy ops07Policy() { return policy("OPS-07"); }
  @Bean public MasteryPolicy ops08Policy() { return policy("OPS-08"); }
  @Bean public MasteryPolicy ops09Policy() { return policy("OPS-09"); }
}
