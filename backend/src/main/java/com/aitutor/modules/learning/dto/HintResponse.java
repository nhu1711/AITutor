package com.aitutor.modules.learning.dto;

/** sequenceNumber and supportLevel intentionally remain separate fields. */
public record HintResponse(String id, int sequenceNumber, String supportLevel, String text) {}
