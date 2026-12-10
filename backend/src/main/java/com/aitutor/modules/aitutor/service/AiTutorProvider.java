package com.aitutor.modules.aitutor.service;

import java.util.Map;

public interface AiTutorProvider {
  record ProviderRequest(
      String promptVersion,
      String systemInstruction,
      String userPrompt,
      String targetStrategy,
      int targetSupportLevel,
      int timeoutMs) {}

  record ProviderResponse(
      String rawJson, String providerModel, int latencyMs, Map<String, Object> tokenUsage) {}

  ProviderResponse generate(ProviderRequest request);
}
