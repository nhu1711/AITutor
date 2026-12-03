package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

/** Provisional five-question result; recognition is client-reported and unverified. */
@Component
public class Num07VersionedMasteryPolicy implements MasteryPolicy {
  public String skillCode() { return "NUM-07"; }
  public String version() { return "num07-v1"; }
  public String evaluate(MasteryEvidenceSummary e) {
    if (e.questionCount() != 5) throw new IllegalArgumentException("Bài kiểm tra cần đủ 5 câu hợp lệ.");
    if (e.correctCount() >= 4 && e.representationCount() >= 2) return "MASTERED";
    return e.correctCount() >= 3 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
