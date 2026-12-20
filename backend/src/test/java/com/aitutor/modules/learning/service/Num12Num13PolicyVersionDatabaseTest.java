package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.transaction.Transactional;
import java.util.UUID;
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
class Num12Num13PolicyVersionDatabaseTest {
  @Autowired JdbcTemplate db;
  @Autowired StudentLearningService learning;

  @Test void newSessionsPinV2WhileRetiredV1SetsRemainForHistory() {
    long gradeId = db.queryForObject("select grade_id from aitutor.skills where code='NUM-12'", Long.class);
    long studentId = db.queryForObject("insert into aitutor.users(username,role,status,grade_id,email_verified_at) "
        + "values(?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "policy-version-" + UUID.randomUUID().toString().substring(0, 8), gradeId);

    for (String code : new String[]{"NUM-12", "NUM-13"}) {
      var sets = db.queryForList("select qs.id,qs.status,qs.policy_version,qs.version_number from aitutor.assessment_question_sets qs "
          + "join aitutor.skills s on s.id=qs.skill_id where s.code=? and qs.set_code='A' order by qs.version_number", code);
      assertEquals(2, sets.size());
      assertEquals("RETIRED", sets.get(0).get("status"));
      assertEquals(code.toLowerCase().replace("-", "") + "-v1", sets.get(0).get("policy_version"));
      assertEquals("PUBLISHED", sets.get(1).get("status"));
      assertEquals(code.toLowerCase().replace("-", "") + "-v2", sets.get(1).get("policy_version"));
      Long oldId = ((Number) sets.get(0).get("id")).longValue();
      Long newId = ((Number) sets.get(1).get("id")).longValue();
      Integer copiedQuestions = db.queryForObject("select count(*) from aitutor.assessment_set_questions old "
          + "join aitutor.assessment_set_questions fresh on fresh.order_index=old.order_index "
          + "and fresh.exercise_id=old.exercise_id and fresh.exercise_version_id=old.exercise_version_id "
          + "and fresh.points=old.points where old.question_set_id=? and fresh.question_set_id=?", Integer.class,
          oldId, newId);
      assertEquals(5, copiedQuestions);

      String publicAssessment = "assessment-skill-" + code.toLowerCase();
      var started = learning.startSession(studentId, publicAssessment);
      assertEquals(publicAssessment, started.get("assessmentId"));
      assertEquals("skill-" + code.toLowerCase(), started.get("skillId"));
      long sessionId = Long.parseLong(String.valueOf(started.get("id")).substring("session-".length()));
      var pinned = db.queryForMap("select question_set_id,policy_version from aitutor.assessment_sessions where id=?", sessionId);
      assertEquals(newId, ((Number) pinned.get("question_set_id")).longValue());
      assertEquals(code.toLowerCase().replace("-", "") + "-v2", pinned.get("policy_version"));
      assertTrue(db.queryForObject("select count(*) from aitutor.assessment_set_questions where question_set_id=?",
          Integer.class, oldId) > 0);
    }
  }
}
