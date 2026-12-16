package com.aitutor.modules.aitutor.service;

import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorConfigVersionItem;
import com.aitutor.modules.admin.service.AdminAiTutorConfigService;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorInteractRequest;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorInteractResponse;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorMessageItem;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorStateResponse;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiVisualAid;
import com.aitutor.modules.aitutor.repository.AiTutorRepository;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AiTutorService {
  private static final Logger log = LoggerFactory.getLogger(AiTutorService.class);
  private static final Set<String> VALID_REQUEST_TYPES =
      Set.of("HINT_REQUEST", "STUDENT_REPLY", "NEXT_STEP");

  public static final String MSG_DISABLED =
      "AI Tutor hiện đang tạm ngưng. Em vẫn có thể tiếp tục làm bài luyện tập.";
  public static final String MSG_OUT_OF_SCOPE =
      "AI Tutor chỉ hỗ trợ nội dung học tập trong phạm vi được cho phép. Em hãy quay lại câu hỏi đang học nhé.";
  public static final String MSG_UNAVAILABLE =
      "AI Tutor tạm thời chưa phản hồi được. Em vẫn có thể tiếp tục làm bài luyện tập nhé.";
  public static final String MSG_DIRECT_ANSWER_REFUSAL =
      "Mình chưa nói ngay đáp án đâu, để em tự tìm ra mới giỏi! Em thử quan sát lại đề bài và đếm từng bước nhỏ nhé.";
  public static final String MSG_TURN_LIMIT =
      "Em đã dùng hết lượt hỏi AI Tutor cho câu này rồi. Em hãy tự tin chọn đáp án và nhấn Kiểm tra nhé!";

  private final CurriculumLearningService curriculum;
  private final AdminAiTutorConfigService configService;
  private final AiTutorRepository repo;
  private final TutoringStrategyEngine strategyEngine;
  private final AiPromptBuilder promptBuilder;
  private final AiTutorProvider provider;
  private final AiResponseValidator validator;
  private final ObjectMapper json;

  public AiTutorService(
      CurriculumLearningService curriculum,
      AdminAiTutorConfigService configService,
      AiTutorRepository repo,
      TutoringStrategyEngine strategyEngine,
      AiPromptBuilder promptBuilder,
      AiTutorProvider provider,
      AiResponseValidator validator,
      ObjectMapper json) {
    this.curriculum = curriculum;
    this.configService = configService;
    this.repo = repo;
    this.strategyEngine = strategyEngine;
    this.promptBuilder = promptBuilder;
    this.provider = provider;
    this.validator = validator;
    this.json = json;
  }

  @Transactional(readOnly = true)
  public AiTutorStateResponse getState(HttpSession session, String runId) {
    long studentId = curriculum.student(session);
    long attemptId = parseAttemptId(runId);
    var ctx = repo.findOwnedAttemptContext(attemptId, studentId);
    if (ctx == null) throw new IllegalArgumentException("Không tìm thấy lượt làm bài.");

    var config = configService.resolveActiveConfig();
    String skillCode = str(ctx.get("skill_code"));
    var existingSession = repo.findSessionByAttempt(attemptId);
    List<AiTutorMessageItem> messages =
        existingSession == null
            ? List.of()
            : repo.listInteractions(longVal(existingSession.get("id"))).stream()
                .map(this::toMessageItem)
                .toList();

    int currentLevel =
        existingSession == null ? 0 : intVal(existingSession.get("current_support_level"));
    int usedTurns = existingSession == null ? 0 : intVal(existingSession.get("turn_count"));
    String sessionStatus =
        existingSession == null ? "NOT_STARTED" : String.valueOf(existingSession.get("status"));

    String unavailableReason = computeUnavailableReason(ctx, config);
    boolean available = unavailableReason == null && !"ENDED".equals(sessionStatus);

    return new AiTutorStateResponse(
        available,
        config.enabled(),
        config.emergencyDisabled(),
        unavailableReason,
        skillCode,
        config.maxSupportLevel(),
        currentLevel,
        config.maxTurnsPerAttempt(),
        usedTurns,
        sessionStatus,
        List.of("Gợi ý cho em", "Em chưa hiểu đề"),
        messages);
  }

  @Transactional
  public AiTutorInteractResponse interact(
      HttpSession session, String runId, AiTutorInteractRequest request) {
    String requestId = UUID.randomUUID().toString().substring(0, 8);
    long studentId = curriculum.student(session);
    long attemptId = parseAttemptId(runId);
    var ctx = repo.findOwnedAttemptContext(attemptId, studentId);
    if (ctx == null) throw new IllegalArgumentException("Không tìm thấy lượt làm bài.");

    if (!"PRACTICE".equals(ctx.get("context")) || ctx.get("assessment_id") != null) {
      throw new IllegalArgumentException("AI Tutor không khả dụng trong bài Đánh giá độc lập.");
    }
    if (!"IN_PROGRESS".equals(ctx.get("status"))) {
      throw new IllegalArgumentException("Lượt luyện tập đã kết thúc.");
    }

    String requestType =
        request.requestType() == null
            ? ""
            : request.requestType().trim().toUpperCase(Locale.ROOT);
    if (!VALID_REQUEST_TYPES.contains(requestType)) {
      throw new IllegalArgumentException("Loại yêu cầu AI Tutor không hợp lệ.");
    }

    var config = configService.resolveActiveConfig();
    if (!config.enabled() || config.emergencyDisabled()) {
      return statelessResponse("AI_UNAVAILABLE", null, null, MSG_DISABLED, 0, config.maxTurnsPerAttempt());
    }
    if (!isInScope(ctx, config)) {
      return statelessResponse(
          "OUT_OF_SCOPE",
          "OUT_OF_SCOPE_REFUSAL",
          null,
          MSG_OUT_OF_SCOPE,
          0,
          config.maxTurnsPerAttempt());
    }

    var existingSession = repo.findSessionByAttempt(attemptId);
    long sessionId;
    int currentLevel;
    int usedTurns;
    if (existingSession == null) {
      sessionId =
          repo.createSession(
              attemptId,
              studentId,
              longVal(ctx.get("exercise_version_id")),
              ctx.get("skill_id") instanceof Number n ? n.longValue() : null,
              config.id());
      currentLevel = 0;
      usedTurns = 0;
    } else {
      if ("ENDED".equals(existingSession.get("status"))) {
        throw new IllegalArgumentException("Phiên AI Tutor của lượt luyện tập này đã kết thúc.");
      }
      sessionId = longVal(existingSession.get("id"));
      currentLevel = intVal(existingSession.get("current_support_level"));
      usedTurns = intVal(existingSession.get("turn_count"));
    }

    if (usedTurns >= config.maxTurnsPerAttempt()) {
      return statelessResponse(
          "AI_UNAVAILABLE",
          null,
          currentLevel,
          MSG_TURN_LIMIT,
          usedTurns,
          config.maxTurnsPerAttempt());
    }

    String studentMsg =
        request.studentMessage() == null ? null : request.studentMessage().trim();
    var inputCheck = validator.validateStudentInput(studentMsg, config.maxStudentMessageChars());
    if ("TOO_LONG".equals(inputCheck.status())) {
      throw new IllegalArgumentException(inputCheck.reason());
    }

    int nextTurn = usedTurns + 1;
    if (studentMsg != null && !studentMsg.isEmpty()) {
      repo.insertInteraction(
          sessionId,
          nextTurn,
          "STUDENT",
          requestType,
          null,
          null,
          studentMsg,
          "STUDENT_INPUT",
          AiPromptBuilder.PROMPT_VERSION,
          config.id(),
          null,
          null,
          null);
    }

    // Handle blocked/out-of-scope/direct-answer input before calling LLM
    if (!inputCheck.isOk()) {
      String outcome =
          "OUT_OF_SCOPE".equals(inputCheck.status()) ? "OUT_OF_SCOPE" : "SAFETY_BLOCKED";
      String replyText =
          "DIRECT_ANSWER_REQUEST".equals(inputCheck.status())
              ? MSG_DIRECT_ANSWER_REFUSAL
              : MSG_OUT_OF_SCOPE;
      String respType =
          "DIRECT_ANSWER_REQUEST".equals(inputCheck.status())
              ? "GUIDING_QUESTION"
              : "OUT_OF_SCOPE_REFUSAL";
      long msgId =
          repo.insertInteraction(
              sessionId,
              nextTurn,
              "AI_TUTOR",
              requestType,
              respType,
              null,
              replyText,
              outcome,
              AiPromptBuilder.PROMPT_VERSION,
              config.id(),
              "backend-guard",
              0,
              null);
      repo.updateSessionProgress(sessionId, currentLevel, nextTurn);
      logSafe(requestId, config.versionNumber(), "backend-guard", 0, outcome);
      return toInteractResponse(
          outcome,
          respType,
          null,
          replyText,
          true,
          List.of("Gợi ý cho em", "Em làm bài tiếp nhé"),
          nextTurn,
          config.maxTurnsPerAttempt(),
          msgId);
    }

    Map<String, Object> publicQuestion = parseMap(str(ctx.get("question_json")));
    Map<String, Object> privateAnswerKey = parseMap(str(ctx.get("answer_key_json")));
    long exerciseId = longVal(ctx.get("exercise_id"));
    long exerciseVersionId = longVal(ctx.get("exercise_version_id"));

    // When the student has already independently stated the exact right answer in chat
    // (either as digits, Vietnamese words, or comparison symbol), acknowledge and celebrate
    // it warmly instead of triggering ANSWER_LEAKAGE fallback, while reminding them to submit
    // via the official Check button so Mastery / Attempts update per BR-05 & BR-15.
    var studentAnswerMatch =
        validator.evaluateStudentChatAnswer(studentMsg, publicQuestion, privateAnswerKey);
    if (studentAnswerMatch == AiResponseValidator.StudentAnswerMatch.MATCHED_CORRECT) {
      String confirmMsg =
          "Chính xác rồi, em giỏi quá! Em đã tự suy nghĩ và tìm ra đúng câu trả lời rồi đó. Bây giờ em hãy chọn hoặc điền kết quả này vào bài tập rồi bấm nút Kiểm tra để hệ thống ghi điểm cho em nhé!";
      int safeLevel = Math.max(1, currentLevel);
      long interactionId =
          repo.insertInteraction(
              sessionId,
              nextTurn,
              "AI_TUTOR",
              requestType,
              "GUIDING_QUESTION",
              safeLevel,
              confirmMsg,
              "AI_HINT_GENERATED",
              AiPromptBuilder.PROMPT_VERSION,
              config.id(),
              "student-answer-confirmed",
              0,
              null);
      repo.updateSessionProgress(sessionId, safeLevel, nextTurn);
      logSafe(requestId, config.versionNumber(), "student-answer-confirmed", 0, "AI_HINT_GENERATED");
      return toInteractResponse(
          "AI_HINT_GENERATED",
          "GUIDING_QUESTION",
          safeLevel,
          confirmMsg,
          false,
          List.of("Em bấm Kiểm tra ngay", "Em làm bài tiếp nhé"),
          nextTurn,
          config.maxTurnsPerAttempt(),
          interactionId,
          null);
    }

    int prevTries = repo.countPreviousPracticeTries(studentId, exerciseId);
    List<String> recentErrors = repo.listRecentErrorCodes(studentId, exerciseId);
    List<String> shownHints =
        repo.listUsedHints(attemptId).stream()
            .map(row -> str(parseMap(str(row.get("content_json"))).get("text")))
            .filter(text -> text != null && !text.isBlank())
            .toList();
    var existingInteractions = repo.listInteractions(sessionId);
    List<String> recentTurns =
        existingInteractions.stream()
            .skip(Math.max(0, existingInteractions.size() - 6L))
            .map(row -> row.get("role") + ": " + row.get("message"))
            .toList();

    var decision =
        strategyEngine.decide(
            requestType,
            currentLevel,
            config.maxSupportLevel(),
            config.allowedStrategies(),
            prevTries,
            recentErrors);

    // BR-18 Emergency check #1 (before LLM call)
    if (configService.isEmergencyDisabled()) {
      return recordUnavailable(
          requestId, sessionId, nextTurn, requestType, currentLevel, config, "emergency-pre");
    }

    var promptReq =
        promptBuilder.build(
            str(ctx.get("skill_code")),
            str(ctx.get("skill_name")),
            str(ctx.get("lesson_title")),
            publicQuestion,
            prevTries,
            recentErrors,
            shownHints,
            recentTurns,
            decision.strategy(),
            decision.supportLevel(),
            requestType,
            studentMsg,
            config.timeoutMs());

    AiTutorProvider.ProviderResponse providerResponse;
    try {
      providerResponse = provider.generate(promptReq);
    } catch (Exception error) {
      logSafe(
          requestId,
          config.versionNumber(),
          "provider-error",
          0,
          "PROVIDER_ERROR:" + error.getClass().getSimpleName());
      return fallbackOrUnavailable(
          requestId,
          sessionId,
          attemptId,
          exerciseVersionId,
          nextTurn,
          requestType,
          decision.supportLevel(),
          currentLevel,
          config);
    }

    String providerTokenUsageJson = encode(providerResponse.tokenUsage());

    // BR-18 Emergency check #2 (immediately after LLM call, before returning to student)
    if (configService.isEmergencyDisabled()) {
      return recordUnavailable(
          requestId,
          sessionId,
          nextTurn,
          requestType,
          currentLevel,
          config,
          "emergency-post",
          providerResponse.latencyMs(),
          providerTokenUsageJson);
    }

    var validated =
        validator.validateProviderOutput(
            providerResponse.rawJson(),
            decision.supportLevel(),
            config.allowedStrategies(),
            publicQuestion,
            privateAnswerKey);

    if (!validated.valid()) {
      logSafe(
          requestId,
          config.versionNumber(),
          providerResponse.providerModel(),
          providerResponse.latencyMs(),
          "VALIDATION_FAILED:" + validated.failureCategory());
      if ("ANSWER_LEAKAGE".equals(validated.failureCategory())
          && validator.studentMentionedAnswerAttempt(studentMsg)) {
        String guidedCheckMsg =
            "Em đã tự suy nghĩ ra câu trả lời cho riêng mình rồi đó! AI Tutor không chấm thay được đâu — em hãy chọn hoặc điền kết quả vào bài tập rồi bấm nút Kiểm tra để xem mình làm đúng chưa nhé!";
        int safeLevel = Math.max(1, decision.supportLevel());
        long interactionId =
            repo.insertInteraction(
                sessionId,
                nextTurn,
                "AI_TUTOR",
                requestType,
                "GUIDING_QUESTION",
                safeLevel,
                guidedCheckMsg,
                "AI_HINT_GENERATED",
                AiPromptBuilder.PROMPT_VERSION,
                config.id(),
                "guardrail-check-prompt",
                providerResponse.latencyMs(),
                providerTokenUsageJson);
        repo.updateSessionProgress(sessionId, Math.max(currentLevel, safeLevel), nextTurn);
        return toInteractResponse(
            "AI_HINT_GENERATED",
            "GUIDING_QUESTION",
            safeLevel,
            guidedCheckMsg,
            false,
            List.of("Em bấm Kiểm tra ngay", "Chỉ em cách kiểm tra lại"),
            nextTurn,
            config.maxTurnsPerAttempt(),
            interactionId,
            null);
      }
      return fallbackOrUnavailable(
          requestId,
          sessionId,
          attemptId,
          exerciseVersionId,
          nextTurn,
          requestType,
          decision.supportLevel(),
          currentLevel,
          config,
          providerResponse.latencyMs(),
          providerTokenUsageJson);
    }

    int updatedLevel = Math.max(currentLevel, validated.supportLevel());
    long interactionId =
        repo.insertInteraction(
            sessionId,
            nextTurn,
            "AI_TUTOR",
            requestType,
            validated.responseType(),
            validated.supportLevel(),
            validated.message(),
            "AI_HINT_GENERATED",
            AiPromptBuilder.PROMPT_VERSION,
            config.id(),
            providerResponse.providerModel(),
            providerResponse.latencyMs(),
            providerTokenUsageJson);
    repo.updateSessionProgress(sessionId, updatedLevel, nextTurn);
    // Sync to hint_usages(source='AI') so attempts.hint_count reflects AI support (BR-05/BR-09)
    repo.recordHintUsageAi(
        attemptId,
        validated.supportLevel(),
        encode(
            Map.of(
                "text", validated.message(),
                "supportLevel", supportLevelLabel(validated.supportLevel()),
                "responseType", validated.responseType())));

    logSafe(
        requestId,
        config.versionNumber(),
        providerResponse.providerModel(),
        providerResponse.latencyMs(),
        "AI_HINT_GENERATED");

    AiVisualAid resolvedVisualAid = validated.visualAid();
    boolean steppingToLevel2 = currentLevel < 2 && validated.supportLevel() >= 2;
    boolean askedForExample =
        studentMsg != null
            && (studentMsg.toLowerCase(Locale.ROOT).contains("ví dụ")
                || studentMsg.toLowerCase(Locale.ROOT).contains("minh họa"));
    if (resolvedVisualAid == null
        && !"OUT_OF_SCOPE_REFUSAL".equals(validated.responseType())
        && (steppingToLevel2 || askedForExample)) {
      resolvedVisualAid =
          defaultSafeVisualAid(
              str(ctx.get("skill_code")), studentMsg, publicQuestion, privateAnswerKey);
    }

    return toInteractResponse(
        "AI_HINT_GENERATED",
        validated.responseType(),
        validated.supportLevel(),
        validated.message(),
        validated.requiresStudentResponse(),
        validated.quickReplies(),
        nextTurn,
        config.maxTurnsPerAttempt(),
        interactionId,
        resolvedVisualAid);
  }

  @Transactional
  public AiTutorStateResponse endSession(HttpSession session, String runId) {
    long studentId = curriculum.student(session);
    long attemptId = parseAttemptId(runId);
    var ctx = repo.findOwnedAttemptContext(attemptId, studentId);
    if (ctx == null) throw new IllegalArgumentException("Không tìm thấy lượt làm bài.");
    var existing = repo.findSessionByAttempt(attemptId);
    if (existing != null && !"ENDED".equals(existing.get("status"))) {
      repo.endSession(longVal(existing.get("id")));
    }
    return getState(session, runId);
  }

  private AiTutorInteractResponse fallbackOrUnavailable(
      String requestId,
      long sessionId,
      long attemptId,
      long exerciseVersionId,
      int turnNumber,
      String requestType,
      int targetLevel,
      int currentLevel,
      AiTutorConfigVersionItem config) {
    return fallbackOrUnavailable(
        requestId,
        sessionId,
        attemptId,
        exerciseVersionId,
        turnNumber,
        requestType,
        targetLevel,
        currentLevel,
        config,
        0,
        null);
  }

  private AiTutorInteractResponse fallbackOrUnavailable(
      String requestId,
      long sessionId,
      long attemptId,
      long exerciseVersionId,
      int turnNumber,
      String requestType,
      int targetLevel,
      int currentLevel,
      AiTutorConfigVersionItem config,
      int latencyMs,
      String tokenUsageJson) {
    if (config.allowApprovedHintFallback()) {
      var editorial = repo.findApprovedEditorialHint(exerciseVersionId, targetLevel);
      if (editorial != null) {
        Map<String, Object> content = parseMap(str(editorial.get("content_json")));
        String text = str(content.get("text"));
        if (text != null && !text.isBlank()) {
          int level = Math.min(config.maxSupportLevel(), Math.max(1, intVal(editorial.get("level"))));
          long interactionId =
              repo.insertInteraction(
                  sessionId,
                  turnNumber,
                  "AI_TUTOR",
                  requestType,
                  "FOCUSED_HINT",
                  level,
                  text,
                  "APPROVED_HINT_FALLBACK",
                  AiPromptBuilder.PROMPT_VERSION,
                  config.id(),
                  "editorial-fallback",
                  latencyMs,
                  tokenUsageJson);
          repo.updateSessionProgress(sessionId, Math.max(currentLevel, level), turnNumber);
          repo.recordHintUsageEditorial(
              attemptId, longVal(editorial.get("id")), level, str(editorial.get("content_json")));
          logSafe(requestId, config.versionNumber(), "editorial-fallback", latencyMs, "APPROVED_HINT_FALLBACK");
          return toInteractResponse(
              "APPROVED_HINT_FALLBACK",
              "FOCUSED_HINT",
              level,
              text,
              false,
              List.of("Em làm bài tiếp nhé"),
              turnNumber,
              config.maxTurnsPerAttempt(),
              interactionId);
        }
      }
    }
    return recordUnavailable(
        requestId,
        sessionId,
        turnNumber,
        requestType,
        currentLevel,
        config,
        "fallback-none",
        latencyMs,
        tokenUsageJson);
  }

  private AiTutorInteractResponse recordUnavailable(
      String requestId,
      long sessionId,
      int turnNumber,
      String requestType,
      int currentLevel,
      AiTutorConfigVersionItem config,
      String reasonTag) {
    return recordUnavailable(
        requestId, sessionId, turnNumber, requestType, currentLevel, config, reasonTag, 0, null);
  }

  private AiTutorInteractResponse recordUnavailable(
      String requestId,
      long sessionId,
      int turnNumber,
      String requestType,
      int currentLevel,
      AiTutorConfigVersionItem config,
      String reasonTag,
      int latencyMs,
      String tokenUsageJson) {
    // Do NOT penalize the student's turn quota when the AI provider is unavailable or errors out.
    int preservedTurns = Math.max(0, turnNumber - 1);
    long interactionId =
        repo.insertInteraction(
            sessionId,
            turnNumber,
            "SYSTEM",
            requestType,
            null,
            null,
            MSG_UNAVAILABLE,
            "AI_UNAVAILABLE",
            AiPromptBuilder.PROMPT_VERSION,
            config.id(),
            reasonTag,
            latencyMs,
            tokenUsageJson);
    repo.updateSessionProgress(sessionId, currentLevel, preservedTurns);
    logSafe(requestId, config.versionNumber(), reasonTag, latencyMs, "AI_UNAVAILABLE");
    return toInteractResponse(
        "AI_UNAVAILABLE",
        null,
        null,
        MSG_UNAVAILABLE,
        false,
        List.of("Em làm bài tiếp nhé"),
        preservedTurns,
        config.maxTurnsPerAttempt(),
        interactionId);
  }

  private String computeUnavailableReason(
      Map<String, Object> ctx, AiTutorConfigVersionItem config) {
    if (!"PRACTICE".equals(ctx.get("context")) || ctx.get("assessment_id") != null) {
      return "AI Tutor chỉ hỗ trợ trong chế độ Luyện tập.";
    }
    if (!"IN_PROGRESS".equals(ctx.get("status"))) {
      return "Lượt luyện tập đã kết thúc.";
    }
    if (!config.enabled() || config.emergencyDisabled()) {
      return MSG_DISABLED;
    }
    if (!isInScope(ctx, config)) {
      return MSG_OUT_OF_SCOPE;
    }
    return null;
  }

  private boolean isInScope(Map<String, Object> ctx, AiTutorConfigVersionItem config) {
    String skillCode = str(ctx.get("skill_code"));
    if (skillCode == null || !config.allowedSkillCodes().contains(skillCode.toUpperCase(Locale.ROOT))) {
      return false;
    }
    if (!config.allowedGradeIds().isEmpty() && ctx.get("grade_id") instanceof Number g) {
      if (!config.allowedGradeIds().contains(g.longValue())) return false;
    }
    if (!config.allowedTopicIds().isEmpty() && ctx.get("topic_id") instanceof Number t) {
      if (!config.allowedTopicIds().contains(t.longValue())) return false;
    }
    return true;
  }

  private boolean studentNeedsVisualSupport(String studentMessage) {
    if (studentMessage == null || studentMessage.isBlank()) return false;
    String lower = studentMessage.trim().toLowerCase(Locale.ROOT);
    return lower.contains("không biết")
        || lower.contains("ko biết")
        || lower.contains("chưa hiểu")
        || lower.contains("ví dụ")
        || lower.contains("minh họa");
  }

  private AiVisualAid defaultSafeVisualAid(
      String skillCode,
      String studentMessage,
      Map<String, Object> publicQuestion,
      Map<String, Object> privateAnswerKey) {
    String code = skillCode == null ? "" : skillCode.trim().toUpperCase(Locale.ROOT);
    String lowerMsg =
        studentMessage == null ? "" : studentMessage.trim().toLowerCase(Locale.ROOT);
    String ansVal =
        privateAnswerKey == null
            ? ""
            : String.valueOf(
                privateAnswerKey.getOrDefault(
                    "count", privateAnswerKey.getOrDefault("value", "")));

    if (code.startsWith("OPS-")) {
      String instr =
          String.valueOf(publicQuestion == null ? "" : publicQuestion.getOrDefault("instruction", ""))
              .toLowerCase(Locale.ROOT);
      boolean isSub =
          instr.contains("trừ") || instr.contains("bớt") || instr.contains("còn lại") || code.equals("OPS-04") || code.equals("OPS-05");
      if (isSub) {
        int left = "3".equals(ansVal) ? 5 : 4;
        int right = 1;
        return new AiVisualAid(
            "ADD_SUB_GROUPS",
            "candy",
            null,
            left,
            right,
            "SUB",
            null,
            null,
            null,
            null,
            null,
            null,
            "Ví dụ phép trừ: Có " + left + " viên kẹo, bớt đi " + right + " viên");
      }
      int left = 2;
      int right = "3".equals(ansVal) ? 2 : 1;
      return new AiVisualAid(
          "ADD_SUB_GROUPS",
          "apple",
          null,
          left,
          right,
          "ADD",
          null,
          null,
          null,
          null,
          null,
          null,
          "Ví dụ phép cộng: Gộp " + left + " quả táo thêm " + right + " quả táo");
    }

    if (publicQuestion != null && publicQuestion.get("comparisonNumbers") instanceof List<?> cmp && cmp.size() == 2) {
      int left = 2;
      int right = 4;
      String a = String.valueOf(cmp.get(0)).trim();
      String b = String.valueOf(cmp.get(1)).trim();
      if (("2".equals(a) && "4".equals(b)) || ("4".equals(a) && "2".equals(b))) {
        left = 3;
        right = 5;
      }
      return new AiVisualAid(
          "COMPARE_GROUPS",
          "apple",
          null,
          left,
          right,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          "Ví dụ so sánh: " + left + " quả táo so với " + right + " quả táo");
    }

    if (publicQuestion != null
        && (publicQuestion.get("numberSequence") != null || publicQuestion.get("orderingNumbers") != null)) {
      List<Integer> exampleSeq = "4".equals(ansVal) ? List.of(1, 2, null, 4) : List.of(2, 3, null, 5);
      return new AiVisualAid(
          "NUMBER_SEQUENCE_EXAMPLE",
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          exampleSeq,
          "Ví dụ dãy số tăng dần từng đơn vị");
    }

    if (publicQuestion != null && publicQuestion.get("displayedNumber") != null) {
      return null;
    }

    if (code.matches("NUM-(08|09|1[0-6])")) {
      int tens = "12".equals(ansVal) ? 2 : 1;
      int ones = "12".equals(ansVal) ? 1 : 2;
      return new AiVisualAid(
          "TENS_UNITS",
          null,
          null,
          null,
          null,
          null,
          tens,
          ones,
          null,
          null,
          null,
          null,
          "Ví dụ: " + tens + " bó chục và " + ones + " que rời");
    }

    if (code.matches("NUM-0[5-7]")) {
      int tens = 1;
      int ones = "12".equals(ansVal) ? 3 : 2;
      return new AiVisualAid(
          "TENS_UNITS",
          null,
          null,
          null,
          null,
          null,
          tens,
          ones,
          null,
          null,
          null,
          null,
          "Ví dụ: 1 bó chục và " + ones + " que rời");
    }

    if (AiResponseValidator.isCountingObjectsExercise(publicQuestion)
        && !lowerMsg.contains("không biết")
        && !lowerMsg.contains("ko biết")) {
      int sampleCount = "3".equals(ansVal) ? 4 : 3;
      return new AiVisualAid(
          "COUNTING_OBJECTS",
          "apple",
          sampleCount,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          "Ví dụ: Chạm từng quả táo để đếm từ 1 đến " + sampleCount);
    }

    return null;
  }

  private AiTutorInteractResponse statelessResponse(
      String outcome,
      String responseType,
      Integer supportLevel,
      String message,
      int usedTurns,
      int maxTurns) {
    return new AiTutorInteractResponse(
        outcome,
        responseType,
        supportLevel,
        message,
        false,
        List.of("Em làm bài tiếp nhé"),
        usedTurns,
        maxTurns,
        "ACTIVE",
        null,
        null);
  }

  private AiTutorInteractResponse toInteractResponse(
      String outcome,
      String responseType,
      Integer supportLevel,
      String message,
      boolean requiresReply,
      List<String> quickReplies,
      int usedTurns,
      int maxTurns,
      long interactionId) {
    return toInteractResponse(
        outcome,
        responseType,
        supportLevel,
        message,
        requiresReply,
        quickReplies,
        usedTurns,
        maxTurns,
        interactionId,
        null);
  }

  private AiTutorInteractResponse toInteractResponse(
      String outcome,
      String responseType,
      Integer supportLevel,
      String message,
      boolean requiresReply,
      List<String> quickReplies,
      int usedTurns,
      int maxTurns,
      long interactionId,
      AiVisualAid visualAid) {
    var item =
        new AiTutorMessageItem(
            interactionId,
            usedTurns,
            "AI_UNAVAILABLE".equals(outcome) ? "SYSTEM" : "AI_TUTOR",
            null,
            responseType,
            supportLevel,
            message,
            outcome,
            Instant.now());
    return new AiTutorInteractResponse(
        outcome,
        responseType,
        supportLevel,
        message,
        requiresReply,
        quickReplies,
        usedTurns,
        maxTurns,
        "ACTIVE",
        item,
        visualAid);
  }

  private AiTutorMessageItem toMessageItem(Map<String, Object> row) {
    return new AiTutorMessageItem(
        longVal(row.get("id")),
        intVal(row.get("turn_number")),
        String.valueOf(row.get("role")),
        str(row.get("request_type")),
        str(row.get("response_type")),
        row.get("support_level") instanceof Number n ? n.intValue() : null,
        String.valueOf(row.get("message")),
        str(row.get("outcome")),
        instant(row.get("created_at")));
  }

  private String supportLevelLabel(int level) {
    return switch (level) {
      case 1 -> "LOW";
      case 2 -> "MEDIUM";
      default -> "HIGH";
    };
  }

  private void logSafe(
      String requestId, int configVersion, String model, int latencyMs, String outcome) {
    log.info(
        "ai_tutor requestId={} configVersion={} promptVersion={} model={} latencyMs={} outcome={}",
        requestId,
        configVersion,
        AiPromptBuilder.PROMPT_VERSION,
        model,
        latencyMs,
        outcome);
  }

  private long parseAttemptId(String runId) {
    if (runId == null || !runId.startsWith("attempt-")) {
      throw new IllegalArgumentException("Mã lượt luyện tập không hợp lệ.");
    }
    try {
      return Long.parseLong(runId.substring("attempt-".length()));
    } catch (NumberFormatException error) {
      throw new IllegalArgumentException("Mã lượt luyện tập không hợp lệ.");
    }
  }

  private Map<String, Object> parseMap(String rawJson) {
    if (rawJson == null || rawJson.isBlank()) return Map.of();
    try {
      return json.readValue(rawJson, new TypeReference<>() {});
    } catch (JsonProcessingException ignored) {
      return Map.of();
    }
  }

  private String encode(Object value) {
    if (value == null) return null;
    try {
      return json.writeValueAsString(value);
    } catch (JsonProcessingException ignored) {
      return "{}";
    }
  }

  private String str(Object value) {
    return value == null ? null : String.valueOf(value);
  }

  private long longVal(Object value) {
    return value instanceof Number n ? n.longValue() : 0L;
  }

  private int intVal(Object value) {
    return value instanceof Number n ? n.intValue() : 0;
  }

  private Instant instant(Object value) {
    if (value instanceof Date date) return date.toInstant();
    if (value instanceof java.time.OffsetDateTime date) return date.toInstant();
    return null;
  }
}
