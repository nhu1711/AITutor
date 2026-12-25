package com.aitutor.modules.aitutor.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.RestClient;

@Component
@ConditionalOnProperty(name = "app.ai.provider", havingValue = "gemini")
public class GeminiAiTutorProvider implements AiTutorProvider {
  private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";
  private static final int DEFAULT_READ_TIMEOUT_MS = 120000;
  private static final int MIN_GEMINI_READ_TIMEOUT_MS = 120000;
  private static final int MAX_GEMINI_READ_TIMEOUT_MS = 120000;
  private static final int[] RETRY_BACKOFF_MS = {600, 1500, 2500};

  private final String apiKey;
  private final String model;
  private final ObjectMapper json;
  private final Map<Integer, RestClient> clientsByTimeout = new ConcurrentHashMap<>();

  public GeminiAiTutorProvider(
      @Value("${GEMINI_API_KEY:}") String apiKey,
      @Value("${app.ai.gemini.model:gemini-3.5-flash-lite}") String model,
      ObjectMapper json) {
    this.apiKey = apiKey == null ? "" : apiKey.trim();
    this.model = model == null || model.isBlank() ? "gemini-3.5-flash-lite" : model.trim();
    this.json = json;
    this.clientsByTimeout.put(DEFAULT_READ_TIMEOUT_MS, buildClient(DEFAULT_READ_TIMEOUT_MS));
  }

  private RestClient buildClient(int readTimeoutMs) {
    var factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(Duration.ofMillis(Math.min(15000, readTimeoutMs)));
    factory.setReadTimeout(Duration.ofMillis(readTimeoutMs));
    return RestClient.builder().requestFactory(factory).build();
  }

  private RestClient clientForTimeout(int requestedTimeoutMs) {
    int effectiveMs =
        requestedTimeoutMs > 0
            ? Math.max(MIN_GEMINI_READ_TIMEOUT_MS, Math.min(MAX_GEMINI_READ_TIMEOUT_MS, requestedTimeoutMs))
            : DEFAULT_READ_TIMEOUT_MS;
    return clientsByTimeout.computeIfAbsent(effectiveMs, this::buildClient);
  }

  @Override
  public ProviderResponse generate(ProviderRequest request) {
    if (apiKey.isEmpty()) {
      throw new IllegalStateException("Chưa cấu hình GEMINI_API_KEY tại backend.");
    }
    long start = System.currentTimeMillis();
    RestClient client = clientForTimeout(request.timeoutMs());

    var body = new LinkedHashMap<String, Object>();
    body.put(
        "systemInstruction",
        Map.of("parts", List.of(Map.of("text", request.systemInstruction()))));
    body.put("contents", buildMultiTurnContents(request));
    body.put(
        "generationConfig",
        Map.of(
            "temperature",
            0.4,
            "maxOutputTokens",
            4096,
            "responseMimeType",
            "application/json",
            "responseSchema",
            responseSchema()));

    String rawResponse = executeWithSingleTransientRetry(client, body);

    int latency = (int) Math.max(0, System.currentTimeMillis() - start);
    try {
      JsonNode root = json.readTree(rawResponse == null ? "{}" : rawResponse);
      String text = extractResponseText(root);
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

  /**
   * Builds a valid Gemini multi-turn {@code contents} array so the model sees its own previous
   * replies as {@code "model"} turns and continues naturally without repeating boilerplate.
   */
  static List<Map<String, Object>> buildMultiTurnContents(ProviderRequest request) {
    var contents = new java.util.ArrayList<Map<String, Object>>();
    var history = request.conversationHistory();
    if (history != null && !history.isEmpty()) {
      String lastRole = null;
      StringBuilder mergedText = new StringBuilder();
      for (AiTutorProvider.ChatTurn turn : history) {
        if (turn == null || turn.text() == null || turn.text().isBlank()) continue;
        String role = "model".equalsIgnoreCase(turn.role()) ? "model" : "user";
        // Gemini requires the first turn in contents to be "user"
        if (contents.isEmpty() && lastRole == null && "model".equals(role)) {
          continue;
        }
        if (role.equals(lastRole)) {
          mergedText.append('\n').append(turn.text().trim());
        } else {
          if (lastRole != null) {
            contents.add(Map.of("role", lastRole, "parts", List.of(Map.of("text", mergedText.toString()))));
          }
          lastRole = role;
          mergedText = new StringBuilder(turn.text().trim());
        }
      }
      if (lastRole != null) {
        // If history ended on a "user" turn, merge the current userPrompt into it so roles strictly alternate
        if ("user".equals(lastRole)) {
          mergedText.append("\n\n").append(request.userPrompt());
          contents.add(Map.of("role", "user", "parts", List.of(Map.of("text", mergedText.toString()))));
          return contents;
        }
        contents.add(Map.of("role", lastRole, "parts", List.of(Map.of("text", mergedText.toString()))));
      }
    }
    contents.add(Map.of("role", "user", "parts", List.of(Map.of("text", request.userPrompt()))));
    return contents;
  }

  private String executeWithSingleTransientRetry(RestClient client, Map<String, Object> body) {
    RuntimeException lastError = null;
    for (int attempt = 0; attempt <= RETRY_BACKOFF_MS.length; attempt++) {
      try {
        return postGenerateContent(client, body);
      } catch (HttpServerErrorException | HttpClientErrorException.TooManyRequests transientError) {
        lastError = transientError;
        if (attempt >= RETRY_BACKOFF_MS.length) {
          throw transientError;
        }
        try {
          Thread.sleep(RETRY_BACKOFF_MS[attempt]);
        } catch (InterruptedException interrupted) {
          Thread.currentThread().interrupt();
          throw transientError;
        }
      }
    }
    throw lastError != null
        ? lastError
        : new IllegalStateException("Gemini API tạm thời không phản hồi.");
  }

  private String postGenerateContent(RestClient client, Map<String, Object> body) {
    return client
        .post()
        .uri(BASE_URL + model + ":generateContent")
        .header("x-goog-api-key", apiKey)
        .contentType(MediaType.APPLICATION_JSON)
        .body(body)
        .retrieve()
        .body(String.class);
  }

  /**
   * Extracts the final model answer text from Gemini candidates, skipping any internal thinking
   * parts ({@code "thought": true}) emitted by reasoning-capable Gemini models.
   */
  static String extractResponseText(JsonNode root) {
    JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
    if (!parts.isArray() || parts.isEmpty()) {
      return "";
    }
    StringBuilder nonThought = new StringBuilder();
    for (JsonNode part : parts) {
      if (part.path("thought").asBoolean(false)) {
        continue;
      }
      String text = part.path("text").asText("");
      if (!text.isEmpty()) {
        nonThought.append(text);
      }
    }
    if (!nonThought.isEmpty()) {
      return nonThought.toString();
    }
    return parts.path(0).path("text").asText("");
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
