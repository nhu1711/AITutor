package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

/** Experimental client-reported handwriting recognition, not verified handwriting proficiency. */
@Component
public class Num03VersionedMasteryPolicy implements MasteryPolicy {
  public String skillCode() { return "NUM-03"; }
  public String version() { return "num03-v1"; }
  public String evaluate(MasteryEvidenceSummary evidence) {
    if (evidence.questionCount() != 11 || evidence.validCount() != 11)
      throw new IllegalArgumentException("Bài viết số cần đủ 11 câu hợp lệ.");
    return evidence.correctCount() >= 10 ? "MASTERED"
        : evidence.correctCount() >= 8 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
