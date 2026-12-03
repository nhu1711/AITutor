package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class VersionedAssessmentSetsTest {
  @Test void selectsLatestPublishedSetsWithVariableQuestionCounts() {
    var repo = Mockito.mock(LearningRepository.class);
    var rows = List.<Map<String, Object>>of(
        Map.of("id", 1L, "set_code", "A", "version_number", 1, "status", "PUBLISHED"),
        Map.of("id", 2L, "set_code", "A", "version_number", 2, "status", "PUBLISHED"),
        Map.of("id", 3L, "set_code", "B", "version_number", 1, "status", "DRAFT"),
        Map.of("id", 4L, "set_code", "C", "version_number", 1, "status", "PUBLISHED"),
        Map.of("id", 5L, "set_code", "D", "version_number", 1, "status", "RETIRED"));
    when(repo.rows(Sql.SET_QUESTIONS, 2L)).thenReturn(List.of(Map.of("order_index", 1), Map.of("order_index", 2), Map.of("order_index", 3)));
    when(repo.rows(Sql.SET_QUESTIONS, 4L)).thenReturn(List.of(Map.of("order_index", 1)));
    var sets = VersionedAssessmentSets.published(repo, rows);
    assertEquals(2, sets.size());
    assertEquals(3, VersionedAssessmentSets.choose(sets, 0).questions().size());
    assertEquals("C", VersionedAssessmentSets.choose(sets, 1).set().get("set_code"));
    assertEquals("A", VersionedAssessmentSets.choose(sets, 2).set().get("set_code"));
    assertEquals("A", VersionedAssessmentSets.defaultSet(sets).set().get("set_code"));
    assertThrows(IllegalStateException.class, () -> VersionedAssessmentSets.defaultSet(List.of(sets.get(1))));
  }
}
