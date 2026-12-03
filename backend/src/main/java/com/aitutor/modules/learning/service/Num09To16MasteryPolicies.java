package com.aitutor.modules.learning.service;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Provisional policies matching the existing five-question mock assessments. */
@Configuration
public class Num09To16MasteryPolicies {
  private static MasteryPolicy policy(String code, boolean capped) {
    return new MasteryPolicy() {
      public String skillCode() { return code; }
      public String version() { return code.toLowerCase().replace("-", "") + "-v1"; }
      public String evaluate(MasteryEvidenceSummary evidence) {
        if (evidence.questionCount() != 5) throw new IllegalArgumentException("Bài kiểm tra cần đủ 5 câu hợp lệ.");
        if (!capped && evidence.correctCount() >= 4 && evidence.representationCount() >= 2) return "MASTERED";
        return evidence.correctCount() >= 3 ? "NEARLY_MASTERED" : "DEVELOPING";
      }
    };
  }

  @Bean public MasteryPolicy num09Policy() { return policy("NUM-09", false); }
  @Bean public MasteryPolicy num10Policy() { return policy("NUM-10", false); }
  @Bean public MasteryPolicy num11Policy() { return policy("NUM-11", false); }
  @Bean public MasteryPolicy num12Policy() { return policy("NUM-12", true); }
  @Bean public MasteryPolicy num13Policy() { return policy("NUM-13", true); }
  @Bean public MasteryPolicy num14Policy() { return policy("NUM-14", false); }
  @Bean public MasteryPolicy num15Policy() { return policy("NUM-15", false); }
  @Bean public MasteryPolicy num16Policy() { return policy("NUM-16", false); }
}
