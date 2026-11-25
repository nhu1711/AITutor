package com.aitutor.modules.learning.dto;

/** Returned after a server-side grading operation. */
public record ExerciseGradeResponse(String attemptId, boolean correct, String feedback) {}
