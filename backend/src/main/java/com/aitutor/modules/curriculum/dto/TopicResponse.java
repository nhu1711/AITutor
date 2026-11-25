package com.aitutor.modules.curriculum.dto;

/** Contract reserved for the future persisted curriculum API. */
public record TopicResponse(String id, String subjectId, String code, String name, String description) {}
