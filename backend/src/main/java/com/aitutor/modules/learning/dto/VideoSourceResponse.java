package com.aitutor.modules.learning.dto;

/** Explicit source discriminator for LOCAL, YOUTUBE, or NONE lesson video rendering. */
public record VideoSourceResponse(String kind, String title, String source, String captionsSource) {}
