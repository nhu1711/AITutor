package com.aitutor.modules.learning.dto;

import java.time.OffsetDateTime;

/** Mastery is scoped to a student and a skill, never to a classroom. */
public record MasteryResponse(
    String studentId,
    String skillId,
    String level,
    int attemptCount,
    OffsetDateTime lastAssessedAt) {}
