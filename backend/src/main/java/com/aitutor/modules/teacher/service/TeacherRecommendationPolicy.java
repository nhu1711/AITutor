package com.aitutor.modules.teacher.service;

/** Temporary evidence guard; it does not establish an approved business rule or diagnose a learner. */
public class TeacherRecommendationPolicy {
  public String recommendationType(String masteryLevel, int evidenceAttemptCount) {
    if (evidenceAttemptCount >= 2 && !"MASTERED".equals(masteryLevel)) return "REVIEW";
    return null;
  }
}
