package com.aitutor.modules.learning.service;

/** Aggregate evidence only; never contains answers or recognition media. */
public record MasteryEvidenceSummary(int questionCount, int validCount, int correctCount,
    int independentCorrectCount, int representationCount) {
  public MasteryEvidenceSummary {
    if (questionCount <= 0 || validCount != questionCount || correctCount < 0 || correctCount > validCount
        || independentCorrectCount < 0 || independentCorrectCount > correctCount
        || representationCount < 0 || representationCount > questionCount)
      throw new IllegalArgumentException("Invalid mastery evidence");
  }
  public double normalizedScore() { return correctCount / (double) validCount; }
}
