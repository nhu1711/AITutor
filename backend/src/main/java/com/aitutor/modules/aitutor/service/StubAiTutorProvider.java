package com.aitutor.modules.aitutor.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.ai.provider", havingValue = "stub", matchIfMissing = true)
public class StubAiTutorProvider implements AiTutorProvider {
  private final ObjectMapper json;

  public StubAiTutorProvider(ObjectMapper json) {
    this.json = json;
  }

  @Override
  public ProviderResponse generate(ProviderRequest request) {
    int level = Math.max(1, Math.min(3, request.targetSupportLevel()));
    String strategy =
        request.targetStrategy() == null ? "GUIDING_QUESTION" : request.targetStrategy();

    String message =
        switch (level) {
          case 1 -> "Em thử nhìn kỹ từng đồ vật trên màn hình rồi chỉ tay đếm chậm từ 1 nhé!";
          case 2 -> "Mình đếm lần lượt từ trái sang phải, mỗi đồ vật chỉ đếm một lần thôi nha.";
          default ->
              "Bước 1: Chạm đồ vật đầu tiên và đọc 1. Bước 2: Đếm tiếp từng cái đến hết. Bước 3: Nhớ số cuối cùng em đọc được nhé!";
        };

    List<String> quickReplies =
        switch (level) {
          case 1 -> List.of("Em đếm lại nhé", "Gợi ý thêm cho em");
          case 2 -> List.of("Em hiểu rồi", "Hướng dẫn từng bước");
          default -> List.of("Em làm bài tiếp nhé");
        };

    var payload = new LinkedHashMap<String, Object>();
    payload.put("responseType", strategy);
    payload.put("supportLevel", level);
    payload.put("message", message);
    payload.put("requiresStudentResponse", level < 3);
    payload.put("quickReplies", quickReplies);

    try {
      String raw = json.writeValueAsString(payload);
      return new ProviderResponse(raw, "stub-grade1-v1", 12, Map.of("stub", true));
    } catch (JsonProcessingException error) {
      throw new IllegalStateException("Không tạo được JSON từ StubAiTutorProvider.", error);
    }
  }
}
