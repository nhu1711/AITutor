package com.aitutor.modules.curriculum.dto;

/** Role is PRIMARY or SUPPORTING. */
public record LessonSkillResponse(SkillResponse skill, String role) {}
