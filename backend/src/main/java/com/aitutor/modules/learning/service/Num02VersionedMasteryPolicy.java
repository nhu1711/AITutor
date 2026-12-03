package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

/** Experimental transcript matching, not independently verified pronunciation. */
@Component
public class Num02VersionedMasteryPolicy implements MasteryPolicy {
  public String skillCode() { return "NUM-02"; }
  public String version() { return "num02-v1"; }
  public String evaluate(MasteryEvidenceSummary evidence) {
    if (evidence.questionCount() != 11 || evidence.validCount() != 11)
      throw new IllegalArgumentException("Bài đọc số cần đủ 11 câu hợp lệ.");
    return evidence.correctCount() >= 10 ? "MASTERED"
        : evidence.correctCount() >= 8 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
