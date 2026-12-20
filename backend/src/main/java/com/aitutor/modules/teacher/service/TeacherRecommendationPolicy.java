package com.aitutor.modules.teacher.service;

/** Review only observed repeated errors or a completed assessment with developing mastery. */
public class TeacherRecommendationPolicy {
  public String recommendationType(String masteryLevel, int evidenceAttemptCount, boolean completedAssessment) {
    if (evidenceAttemptCount >= 2 && !"MASTERED".equals(masteryLevel)) return "REVIEW";
    if ("DEVELOPING".equals(masteryLevel) && completedAssessment) return "REVIEW";
    return null;
  }
}
