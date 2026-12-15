package com.aitutor.modules.aitutor.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@ConditionalOnProperty(name = "app.ai.provider", havingValue = "gemini")
public class GeminiAiTutorProvider implements AiTutorProvider {
  private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";

  private final String apiKey;
  private final String model;
  private final ObjectMapper json;
  private final RestClient restClient;

  public GeminiAiTutorProvider(
      @Value("${GEMINI_API_KEY:}") String apiKey,
      @Value("${app.ai.gemini.model:gemini-3.5-flash-lite}") String model,
      ObjectMapper json) {
    this.apiKey = apiKey == null ? "" : apiKey.trim();
    this.model = model == null || model.isBlank() ? "gemini-3.5-flash-lite" : model.trim();
    this.json = json;
    var factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(Duration.ofMillis(5000));
    factory.setReadTimeout(Duration.ofMillis(20000));
    this.restClient = RestClient.builder().requestFactory(factory).build();
  }

  @Override
  public ProviderResponse generate(ProviderRequest request) {
    if (apiKey.isEmpty()) {
      throw new IllegalStateException("Chưa cấu hình GEMINI_API_KEY tại backend.");
    }
    long start = System.currentTimeMillis();
    RestClient client = this.restClient;

    var body = new LinkedHashMap<String, Object>();
    body.put(
        "systemInstruction",
        Map.of("parts", List.of(Map.of("text", request.systemInstruction()))));
    body.put(
        "contents",
        List.of(Map.of("role", "user", "parts", List.of(Map.of("text", request.userPrompt())))));
    body.put(
        "generationConfig",
        Map.of(
            "temperature",
            0.4,
            "maxOutputTokens",
            1024,
            "responseMimeType",
            "application/json",
            "responseSchema",
            responseSchema()));

    String rawResponse =
        client
            .post()
            .uri(BASE_URL + model + ":generateContent")
            .header("x-goog-api-key", apiKey)
            .contentType(MediaType.APPLICATION_JSON)
            .body(body)
            .retrieve()
            .body(String.class);

    int latency = (int) Math.max(0, System.currentTimeMillis() - start);
    try {
      JsonNode root = json.readTree(rawResponse == null ? "{}" : rawResponse);
      String text =
          root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
      Map<String, Object> usage = new LinkedHashMap<>();
      JsonNode meta = root.path("usageMetadata");
      if (!meta.isMissingNode()) {
        usage.put("promptTokens", meta.path("promptTokenCount").asInt(0));
        usage.put("candidateTokens", meta.path("candidatesTokenCount").asInt(0));
        usage.put("totalTokens", meta.path("totalTokenCount").asInt(0));
      }
      return new ProviderResponse(text, model, latency, usage);
    } catch (Exception error) {
      throw new IllegalStateException("Không phân tích được phản hồi từ Gemini API.", error);
    }
  }

  private Map<String, Object> responseSchema() {
    var props = new LinkedHashMap<String, Object>();
    props.put(
        "responseType",
        Map.of(
            "type",
            "STRING",
            "enum",
            List.of(
                "DIAGNOSTIC_QUESTION",
                "GUIDING_QUESTION",
                "FOCUSED_HINT",
                "STEP_BY_STEP_SCAFFOLDING",
                "CONCEPTUAL_EXPLANATION",
                "OUT_OF_SCOPE_REFUSAL")));
    props.put("supportLevel", Map.of("type", "INTEGER"));
    props.put("message", Map.of("type", "STRING"));
    props.put("requiresStudentResponse", Map.of("type", "BOOLEAN"));
    props.put("quickReplies", Map.of("type", "ARRAY", "items", Map.of("type", "STRING")));
    var visualProps = new LinkedHashMap<String, Object>();
    visualProps.put(
        "kind",
        Map.of(
            "type",
            "STRING",
            "enum",
            List.of(
                "COUNTING_OBJECTS",
                "COMPARE_GROUPS",
                "NUMBER_SEQUENCE_EXAMPLE",
                "ADD_SUB_GROUPS",
                "TENS_UNITS")));
    visualProps.put("item", Map.of("type", "STRING"));
    visualProps.put("count", Map.of("type", "INTEGER"));
    visualProps.put("leftCount", Map.of("type", "INTEGER"));
    visualProps.put("rightCount", Map.of("type", "INTEGER"));
    visualProps.put("operation", Map.of("type", "STRING", "enum", List.of("ADD", "SUB")));
    visualProps.put("tens", Map.of("type", "INTEGER"));
    visualProps.put("ones", Map.of("type", "INTEGER"));
    visualProps.put("start", Map.of("type", "INTEGER"));
    visualProps.put("end", Map.of("type", "INTEGER"));
    visualProps.put("highlight", Map.of("type", "INTEGER"));
    visualProps.put(
        "sequence",
        Map.of("type", "ARRAY", "items", Map.of("type", "INTEGER", "nullable", true)));
    visualProps.put("caption", Map.of("type", "STRING"));
    props.put(
        "visualAid",
        Map.of("type", "OBJECT", "nullable", true, "properties", visualProps));
    return Map.of(
        "type",
        "OBJECT",
        "properties",
        props,
        "required",
        List.of("responseType", "supportLevel", "message", "requiresStudentResponse"));
  }
}
