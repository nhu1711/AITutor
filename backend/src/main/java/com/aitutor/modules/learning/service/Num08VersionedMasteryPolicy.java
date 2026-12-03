package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

/** Provisional policy for grouping and sorting one ten. */
@Component
public class Num08VersionedMasteryPolicy implements MasteryPolicy {
  public String skillCode() { return "NUM-08"; }
  public String version() { return "num08-v1"; }
  public String evaluate(MasteryEvidenceSummary e) {
    if (e.questionCount() != 5) throw new IllegalArgumentException("Bài kiểm tra cần đủ 5 câu hợp lệ.");
    if (e.correctCount() >= 4 && e.independentCorrectCount() >= 1 && e.representationCount() >= 2) return "MASTERED";
    return e.correctCount() >= 3 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
