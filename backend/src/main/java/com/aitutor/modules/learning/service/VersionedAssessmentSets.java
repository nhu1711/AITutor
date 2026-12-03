package com.aitutor.modules.learning.service;

import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Internal set selection; it does not activate an additional skill or expose an API. */
final class VersionedAssessmentSets {
  record Definition(Map<String, Object> set, List<Map<String, Object>> questions) {}
  private VersionedAssessmentSets() {}

  static List<Definition> published(LearningRepository repo, List<Map<String, Object>> records) {
    var latest = new LinkedHashMap<String, Map<String, Object>>();
    records.stream().filter(row -> "PUBLISHED".equals(row.get("status")))
        .sorted(Comparator.comparing((Map<String, Object> row) -> String.valueOf(row.get("set_code")))
            .thenComparing(Comparator.comparingInt((Map<String, Object> row) -> ((Number) row.get("version_number")).intValue()).reversed()))
        .forEach(row -> latest.putIfAbsent(String.valueOf(row.get("set_code")), row));
    var result = new ArrayList<Definition>();
    for (var set : latest.values()) {
      var questions = repo.rows(Sql.SET_QUESTIONS, set.get("id"));
      if (questions.isEmpty()) throw new IllegalStateException("Bộ câu hỏi không hợp lệ.");
      for (int i = 0; i < questions.size(); i++) {
        if (!(questions.get(i).get("order_index") instanceof Number n) || n.intValue() != i + 1)
          throw new IllegalStateException("Bộ câu hỏi không hợp lệ.");
      }
      result.add(new Definition(set, List.copyOf(questions)));
    }
    return List.copyOf(result);
  }

  static Definition choose(List<Definition> sets, int previous) {
    if (sets.isEmpty() || previous < 0) throw new IllegalArgumentException("Bộ câu hỏi không khả dụng.");
    return sets.get(previous % sets.size());
  }

  /** Resolve set A when an explicit selection is unavailable. */
  static Definition defaultSet(List<Definition> sets) {
    return sets.stream().filter(item -> "A".equals(item.set().get("set_code"))).findFirst()
        .orElseThrow(() -> new IllegalStateException("Bộ câu hỏi mặc định chưa được công bố."));
  }
}
