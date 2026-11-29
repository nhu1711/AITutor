package com.aitutor.modules.learning.service;

import org.springframework.stereotype.Component;

@Component
public class Num01MasteryPolicy {
  public String evaluate(int correct, int total, int correctDirectInteractions, int representationCount) {
    if (total >= 5 && correct >= 4 && correctDirectInteractions >= 2 && representationCount >= 2) return "MASTERED";
    return correct >= 3 ? "NEARLY_MASTERED" : "DEVELOPING";
  }
}
