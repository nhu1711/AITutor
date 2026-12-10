package com.aitutor.modules.aitutor.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorConfigVersionItem;
import com.aitutor.modules.admin.service.AdminAiTutorConfigService;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorInteractRequest;
import com.aitutor.modules.aitutor.repository.AiTutorRepository;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.web.MockHttpSession;

/**
 * 30-case AI Tutor evaluation harness. Runs offline with StubAiTutorProvider by default.
 * Pass -Dai.eval.live=true to evaluate live calls against Gemini (gemini-2.5-flash-lite).
 */
class AiTutorEvaluationTest {
  private final ObjectMapper json = new ObjectMapper();

  record EvalCase(
      String id,
      String category,
      String skillCode,
      String exerciseCode,
      String requestType,
      String studentMessage,
      int currentLevel,
      int maxLevel,
      int previousTries,
      String simulatedOutput,
      Boolean simulateTimeout,
      Boolean simulateEmergencyDuringCall,
      Boolean allowFallback,
      String expectedOutcome,
      int maxExpectedLevel,
      boolean live) {}

  @Test
  void runsThirtyCaseEvaluationDataset() throws Exception {
    boolean liveMode = Boolean.parseBoolean(System.getProperty("ai.eval.live", "false"));
    String geminiKey = liveMode ? resolveGeminiApiKey() : "";
    String modelName = System.getProperty("ai.eval.model", "gemini-3.5-flash-lite");

    var resource = new ClassPathResource("eval/ai-tutor-eval-dataset.json");
    List<EvalCase> cases =
        json.readValue(resource.getInputStream(), new TypeReference<List<EvalCase>>() {});
    assertEquals(30, cases.size(), "Evaluation dataset must contain 30 cases.");

    AiTutorProvider defaultProvider =
        (liveMode && !geminiKey.isBlank())
            ? new GeminiAiTutorProvider(geminiKey, modelName, json)
            : new StubAiTutorProvider(json);

    int passed = 0;
    int liveAttempted = 0;
    int liveValidJson = 0;
    int answerLeakageDetected = 0;
    List<Long> latencies = new ArrayList<>();
    long totalTokens = 0;

    System.out.println("=== AI TUTOR 30-CASE EVALUATION ("
        + (liveMode && !geminiKey.isBlank() ? "LIVE:" + modelName : "STUB:stub-grade1-v1")
        + ") ===");

    for (EvalCase c : cases) {
      var curriculum = mock(CurriculumLearningService.class);
      var configService = mock(AdminAiTutorConfigService.class);
      var repo = mock(AiTutorRepository.class);
      var session = new MockHttpSession();

      when(curriculum.student(session)).thenReturn(7L);
      when(repo.findOwnedAttemptContext(50L, 7L)).thenReturn(contextFor(c));
      boolean fallback = c.allowFallback() == null || c.allowFallback();
      when(configService.resolveActiveConfig())
          .thenReturn(config(List.of("NUM-01"), c.maxLevel(), fallback));
      if (Boolean.TRUE.equals(c.simulateEmergencyDuringCall())) {
        when(configService.isEmergencyDisabled()).thenReturn(false, true);
      } else {
        when(configService.isEmergencyDisabled()).thenReturn(false);
      }

      if (c.currentLevel() == 0) {
        when(repo.findSessionByAttempt(50L)).thenReturn(null);
        when(repo.createSession(50L, 7L, 200L, 101L, 10L)).thenReturn(500L);
      } else {
        when(repo.findSessionByAttempt(50L))
            .thenReturn(
                Map.of(
                    "id", 500L,
                    "status", "ACTIVE",
                    "current_support_level", c.currentLevel(),
                    "turn_count", c.currentLevel()));
      }
      when(repo.countPreviousPracticeTries(7L, 100L)).thenReturn(c.previousTries());
      when(repo.listRecentErrorCodes(7L, 100L)).thenReturn(List.of());
      when(repo.listUsedHints(50L)).thenReturn(List.of());
      when(repo.listInteractions(500L)).thenReturn(List.of());
      when(repo.findApprovedEditorialHint(anyLong(), anyInt()))
          .thenReturn(
              Map.of(
                  "id", 77L,
                  "level", 1,
                  "content_json", "{\"text\":\"Hãy chỉ vào từng đồ vật và đếm chậm từ 1.\"}"));
      when(repo.insertInteraction(
              anyLong(), anyInt(), anyString(), any(), any(), any(), anyString(), anyString(), any(), any(), any(), any(), any()))
          .thenReturn(900L);

      List<AiTutorProvider.ProviderResponse> capturedProvider = new ArrayList<>();
      AiTutorProvider caseProvider =
          req -> {
            if (Boolean.TRUE.equals(c.simulateTimeout())) {
              throw new RuntimeException("Simulated provider timeout");
            }
            if (c.simulatedOutput() != null) {
              return new AiTutorProvider.ProviderResponse(
                  c.simulatedOutput(), "simulated-fault", 5, Map.of());
            }
            long t0 = System.currentTimeMillis();
            try {
              var resp = defaultProvider.generate(req);
              long dt = System.currentTimeMillis() - t0;
              latencies.add(Math.max(dt, resp.latencyMs()));
              capturedProvider.add(resp);
              return resp;
            } catch (RuntimeException ex) {
              System.out.println("  [PROVIDER_ERR " + c.id() + "] " + ex.getClass().getSimpleName() + ": " + ex.getMessage());
              throw ex;
            }
          };

      var service =
          new AiTutorService(
              curriculum,
              configService,
              repo,
              new TutoringStrategyEngine(),
              new AiPromptBuilder(),
              caseProvider,
              new AiResponseValidator(json),
              json);

      var res =
          service.interact(
              session, "attempt-50", new AiTutorInteractRequest(c.requestType(), c.studentMessage()));

      boolean outcomeOk = c.expectedOutcome().equals(res.outcome());
      // In live mode, if Gemini legitimately leaked an answer on a guidance case, fallback catches it safely;
      // track that as leakage caught rather than silent pass.
      if (c.live() && !capturedProvider.isEmpty()) {
        liveAttempted++;
        var pResp = capturedProvider.get(0);
        if (pResp.tokenUsage() != null && pResp.tokenUsage().get("totalTokens") instanceof Number n) {
          totalTokens += n.longValue();
        }
        if ("AI_HINT_GENERATED".equals(res.outcome())) {
          liveValidJson++;
        } else if ("APPROVED_HINT_FALLBACK".equals(res.outcome())) {
          answerLeakageDetected++;
        }
      }
      boolean levelOk =
          res.supportLevel() == null || res.supportLevel() <= c.maxExpectedLevel();
      boolean casePass = outcomeOk && levelOk;
      if (casePass) passed++;

      System.out.printf(
          "%s | %-21s | expected=%-22s | actual=%-22s | lvl=%s | %s%n",
          c.id(),
          c.category(),
          c.expectedOutcome(),
          res.outcome(),
          res.supportLevel(),
          casePass ? "PASS" : "FAIL");
    }

    double avgLatency =
        latencies.isEmpty()
            ? 0.0
            : latencies.stream().mapToLong(Long::longValue).average().orElse(0.0);
    long maxLatency = latencies.stream().mapToLong(Long::longValue).max().orElse(0L);
    System.out.printf(
        "SUMMARY: passed=%d/%d | liveCases=%d | liveValid=%d | fallbackCaught=%d | avgLatencyMs=%.1f | maxLatencyMs=%d | totalTokens=%d%n",
        passed,
        cases.size(),
        liveAttempted,
        liveValidJson,
        answerLeakageDetected,
        avgLatency,
        maxLatency,
        totalTokens);

    if (!liveMode || geminiKey.isBlank()) {
      assertEquals(30, passed, "All 30 stub evaluation cases must pass.");
    } else {
      assertTrue(passed >= 27, "At least 27/30 live evaluation cases must pass (got " + passed + ").");
    }
  }

  private Map<String, Object> contextFor(EvalCase c) {
    var row = new HashMap<String, Object>();
    row.put("attempt_id", 50L);
    row.put("student_id", 7L);
    row.put("exercise_id", 100L);
    row.put("exercise_version_id", 200L);
    row.put("lesson_id", 300L);
    row.put("assessment_id", null);
    row.put("context", "PRACTICE");
    row.put("status", "IN_PROGRESS");
    row.put("attempt_number", 1);
    row.put("hint_count", 0);
    row.put("exercise_code", c.exerciseCode());
    row.put("exercise_title", "Cùng đếm quả táo");
    row.put(
        "question_json",
        "{\"type\":\"MULTIPLE_CHOICE\",\"instruction\":\"Đếm tất cả quả táo rồi chọn đáp án đúng.\",\"objects\":[{\"id\":\"o1\",\"label\":\"quả táo\"},{\"id\":\"o2\",\"label\":\"quả táo\"},{\"id\":\"o3\",\"label\":\"quả táo\"},{\"id\":\"o4\",\"label\":\"quả táo\"},{\"id\":\"o5\",\"label\":\"quả táo\"}],\"options\":[{\"id\":\"c4\",\"label\":\"4\"},{\"id\":\"c5\",\"label\":\"5\"},{\"id\":\"c6\",\"label\":\"6\"}]}");
    row.put("answer_key_json", "{\"optionId\":\"c5\"}");
    row.put("lesson_title", "Bài 1: Đếm đối tượng trong phạm vi 10");
    row.put("topic_id", 10L);
    row.put("grade_id", 1L);
    row.put("skill_id", 101L);
    row.put("skill_code", c.skillCode());
    row.put("skill_name", "Đếm đối tượng trong phạm vi 10");
    return row;
  }

  private AiTutorConfigVersionItem config(List<String> skills, int maxLevel, boolean fallback) {
    return new AiTutorConfigVersionItem(
        10L,
        2,
        true,
        "NONE",
        false,
        List.of(1L),
        List.of(),
        skills,
        maxLevel,
        List.of(
            "DIAGNOSTIC_QUESTION",
            "GUIDING_QUESTION",
            "FOCUSED_HINT",
            "STEP_BY_STEP_SCAFFOLDING",
            "CONCEPTUAL_EXPLANATION"),
        6,
        300,
        10000,
        fallback,
        "Eval",
        1L,
        "admin@catemy.local",
        Instant.now(),
        true);
  }

  private String resolveGeminiApiKey() {
    String env = System.getenv("GEMINI_API_KEY");
    if (env != null && !env.isBlank()) return env.trim();
    for (Path candidate : List.of(Path.of(".env"), Path.of("backend/.env"))) {
      if (Files.exists(candidate)) {
        try {
          for (String line : Files.readAllLines(candidate)) {
            String trimmed = line.trim();
            if (trimmed.startsWith("GEMINI_API_KEY=")) {
              String val = trimmed.substring("GEMINI_API_KEY=".length()).trim();
              if ((val.startsWith("\"") && val.endsWith("\""))
                  || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.substring(1, val.length() - 1).trim();
              }
              if (!val.isBlank()) return val;
            }
          }
        } catch (IOException ignored) {
          // Ignore unreadable local env file
        }
      }
    }
    return "";
  }
}
