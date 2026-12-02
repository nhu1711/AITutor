package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

@Component
public class Num01VersionedMasteryPolicy implements MasteryPolicy {
  private final Num01MasteryPolicy original;
  public Num01VersionedMasteryPolicy(Num01MasteryPolicy original) { this.original = original; }
  public String skillCode() { return "NUM-01"; }
  public String version() { return "num01-v1"; }
  public String evaluate(MasteryEvidenceSummary e) {
    return original.evaluate(e.correctCount(), e.questionCount(), e.independentCorrectCount(), e.representationCount());
  }
}
