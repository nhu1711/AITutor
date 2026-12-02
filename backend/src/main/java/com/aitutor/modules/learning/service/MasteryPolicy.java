package com.aitutor.modules.learning.service;

public interface MasteryPolicy {
  String skillCode();
  String version();
  String evaluate(MasteryEvidenceSummary evidence);
}
