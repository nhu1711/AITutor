package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

/** Provisional transcript matching; pronunciation is not independently verified. */
@Component
public class Num06VersionedMasteryPolicy implements MasteryPolicy {
  public String skillCode() { return "NUM-06"; }
  public String version() { return "num06-v1"; }
  public String evaluate(MasteryEvidenceSummary e) {
    if (e.questionCount() != 5) throw new IllegalArgumentException("Bài kiểm tra cần đủ 5 câu hợp lệ.");
    return e.correctCount() >= 4 ? "MASTERED" : e.correctCount() >= 3 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
