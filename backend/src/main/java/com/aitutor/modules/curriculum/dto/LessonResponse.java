package com.aitutor.modules.curriculum.dto;

import java.util.List;

/** Contract reserved for the future persisted curriculum API. */
public record LessonResponse(
    String id,
    String topicId,
    String code,
    String title,
    String summary,
    int minutes,
    List<LessonSkillResponse> skills) {}
