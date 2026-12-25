package com.aitutor.modules.aitutor.service;

import java.util.List;
import java.util.Map;

public interface AiTutorProvider {
  record ChatTurn(String role, String text) {}

  record ProviderRequest(
      String promptVersion,
      String systemInstruction,
      String userPrompt,
      String targetStrategy,
      int targetSupportLevel,
      int timeoutMs,
      List<ChatTurn> conversationHistory) {
    public ProviderRequest(
        String promptVersion,
        String systemInstruction,
        String userPrompt,
        String targetStrategy,
        int targetSupportLevel,
        int timeoutMs) {
      this(
          promptVersion,
          systemInstruction,
          userPrompt,
          targetStrategy,
          targetSupportLevel,
          timeoutMs,
          List.of());
    }
  }

  record ProviderResponse(
      String rawJson, String providerModel, int latencyMs, Map<String, Object> tokenUsage) {}

  ProviderResponse generate(ProviderRequest request);
}
