package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

/** Provisional NUM-04 policy for five independently completed questions. */
@Component
public class Num04VersionedMasteryPolicy implements MasteryPolicy {
  public String skillCode() { return "NUM-04"; }
  public String version() { return "num04-v1"; }
  public String evaluate(MasteryEvidenceSummary evidence) {
    if (evidence.questionCount() != 5) throw new IllegalArgumentException("Bài kiểm tra cần đủ 5 câu hợp lệ.");
    if (evidence.correctCount() >= 4 && evidence.representationCount() >= 2) return "MASTERED";
    return evidence.correctCount() >= 3 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
