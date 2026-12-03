package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

/** Provisional policy; a correct drag is interaction evidence, not proof of counting aloud. */
@Component
public class Num05VersionedMasteryPolicy implements MasteryPolicy {
  public String skillCode() { return "NUM-05"; }
  public String version() { return "num05-v1"; }
  public String evaluate(MasteryEvidenceSummary e) {
    if (e.questionCount() != 5) throw new IllegalArgumentException("Bài kiểm tra cần đủ 5 câu hợp lệ.");
    if (e.correctCount() >= 4 && e.independentCorrectCount() >= 1) return "MASTERED";
    return e.correctCount() >= 3 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
