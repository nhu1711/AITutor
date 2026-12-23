package com.aitutor.modules.teacher.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class TeacherContentPreviewDatabaseTest {
  @Autowired JdbcTemplate db;
  @Autowired TeacherCoreRepository repository;

  @Test void previewUsesStudentVersionEvenWhenNoCurrentPublicationExists() {
    var exercise = db.queryForMap("select e.id,s.grade_id from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id join aitutor.skills s on s.id=es.skill_id "
        + "where e.code='EX-N01-01' limit 1");
    long exerciseId = ((Number) exercise.get("id")).longValue();
    long gradeId = ((Number) exercise.get("grade_id")).longValue();
    db.update("update aitutor.exercise_version_publications set is_current=false where exercise_id=?", exerciseId);
    var rows = repository.exerciseQuestionPreview(exerciseId, gradeId);
    assertFalse(rows.isEmpty());
    Integer latest = db.queryForObject("select max(version_number) from aitutor.exercise_versions where exercise_id=?", Integer.class, exerciseId);
    assertEquals(latest, ((Number) rows.get(0).get("version_number")).intValue());
  }

  @Test void legacyNum01PreviewContainsOnlyTheFiveSetAQuestions() {
    Long assessmentId = db.queryForObject("select id from aitutor.assessments where code='assessment-num-01-a'", Long.class);
    var rows = repository.assessmentQuestionPreviews(assessmentId);
    assertEquals(5, rows.size());
    assertEquals(java.util.List.of("ASMT-N01-01", "ASMT-N01-02", "ASMT-N01-03", "ASMT-N01-04", "ASMT-N01-05"),
        rows.stream().map(row -> (String) row.get("code")).toList());
  }

  @Test void numberReadingAssessmentUsesStudentQuestionOrder() {
    Long id = db.queryForObject("select id from aitutor.assessments where code='assessment-skill-num-02'", Long.class);
    var codes = repository.assessmentQuestionPreviews(id).stream().map(row -> (String) row.get("code")).toList();
    assertEquals(11, codes.size());
    assertEquals(codes.stream().sorted().toList(), codes);
  }
}
