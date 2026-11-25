package com.aitutor.modules.learning.dto;

import com.fasterxml.jackson.databind.JsonNode;

/** The future endpoint validates the type against the persisted exercise version. */
public record ExerciseAnswerRequest(String type, JsonNode answer) {}
