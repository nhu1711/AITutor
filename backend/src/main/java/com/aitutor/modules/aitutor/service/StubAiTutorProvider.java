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
          case 2 ->
              "Mình thử ví dụ nhỏ với 3 quả táo trước nha: chỉ tay đếm 1, 2, 3 — mỗi quả chỉ đếm đúng một lần. Giờ em làm y như vậy với hình trong bài nhé!";
          default ->
              "Mình cùng làm từng bước nhé! Bước 1: Chạm đồ vật đầu tiên bên trái và đọc 1. Bước 2: Đếm tiếp lần lượt từng cái đến hết. Bước 3: Nhớ số cuối cùng rồi chọn vào bài và bấm Kiểm tra nha!";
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
    if (level >= 2) {
      payload.put(
          "visualAid",
          Map.of(
              "kind", "COUNTING_OBJECTS",
              "item", "apple",
              "count", 3,
              "caption", "Ví dụ: Đếm 1, 2, 3 quả táo"));
    }

    try {
      String raw = json.writeValueAsString(payload);
      return new ProviderResponse(raw, "stub-grade1-v1", 12, Map.of("stub", true));
    } catch (JsonProcessingException error) {
      throw new IllegalStateException("Không tạo được JSON từ StubAiTutorProvider.", error);
    }
  }
}
