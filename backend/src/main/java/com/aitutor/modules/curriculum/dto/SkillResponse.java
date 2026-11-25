package com.aitutor.modules.curriculum.dto;

/** A skill stays distinct from a lesson in the future curriculum API. */
public record SkillResponse(
    String id,
    String code,
    String name,
    String observableIndicator,
    String learningOutcomeCode) {}
