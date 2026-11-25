package com.aitutor.modules.curriculum.dto;

public record SubjectResponse(
    String id, String name, String grade, String description, boolean available) {}
