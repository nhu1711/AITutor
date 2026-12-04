package com.aitutor.modules.admin.repository;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminExerciseRepository {
  private final JdbcTemplate db;

  public AdminExerciseRepository(JdbcTemplate db) {
    this.db = db;
  }

  public boolean activeAdmin(long id) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.users u "
                + "join aitutor.admin_mfa_credentials m on m.user_id=u.id "
                + "where u.id=? and u.role='ADMIN' and u.status='ACTIVE' and m.enabled_at is not null)",
            Boolean.class,
            id));
  }

  public List<Map<String, Object>> listExercises() {
    return db.queryForList(
        "select id,code,title,exercise_type,difficulty,status,origin,instruction_audio_text,created_at "
            + "from aitutor.exercises order by created_at desc,id desc");
  }

  public Map<String, Object> findExercise(long id, boolean lock) {
    var rows =
        db.queryForList(
            "select id,code,title,exercise_type,difficulty,status,origin,instruction_audio_text,created_at "
                + "from aitutor.exercises where id=?"
                + (lock ? " for update" : ""),
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean codeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.exercises where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public List<Map<String, Object>> listVersions() {
    return db.queryForList(
        "select v.id,v.exercise_id,v.version_number,v.question_data::text question_json,"
            + "v.answer_key::text answer_json,v.grading_rule::text grading_json,v.created_at,"
            + "(p.exercise_version_id is not null) published,"
            + "coalesce(p.is_current,false) current_publication,p.published_at,"
            + "(select count(*) from aitutor.attempts a where a.exercise_version_id=v.id) attempt_count,"
            + "(select count(*) from aitutor.assessment_set_questions q where q.exercise_version_id=v.id) set_count "
            + "from aitutor.exercise_versions v "
            + "left join aitutor.exercise_version_publications p on p.exercise_version_id=v.id "
            + "order by v.exercise_id,v.version_number desc,v.id desc");
  }

  public List<Map<String, Object>> listVersionsForExercise(long exerciseId) {
    return db.queryForList(
        "select v.id,v.exercise_id,v.version_number,v.question_data::text question_json,"
            + "v.answer_key::text answer_json,v.grading_rule::text grading_json,v.created_at,"
            + "(p.exercise_version_id is not null) published,"
            + "coalesce(p.is_current,false) current_publication,p.published_at,"
            + "(select count(*) from aitutor.attempts a where a.exercise_version_id=v.id) attempt_count,"
            + "(select count(*) from aitutor.assessment_set_questions q where q.exercise_version_id=v.id) set_count "
            + "from aitutor.exercise_versions v "
            + "left join aitutor.exercise_version_publications p on p.exercise_version_id=v.id "
            + "where v.exercise_id=? order by v.version_number desc,v.id desc",
        exerciseId);
  }

  public Map<String, Object> findVersion(long exerciseId, long versionId) {
    var rows =
        db.queryForList(
            "select v.id,v.exercise_id,v.version_number,v.question_data::text question_json,"
                + "v.answer_key::text answer_json,v.grading_rule::text grading_json,v.created_at,"
                + "(p.exercise_version_id is not null) published,"
                + "coalesce(p.is_current,false) current_publication,p.published_at,"
                + "(select count(*) from aitutor.attempts a where a.exercise_version_id=v.id) attempt_count,"
                + "(select count(*) from aitutor.assessment_set_questions q where q.exercise_version_id=v.id) set_count "
                + "from aitutor.exercise_versions v "
                + "left join aitutor.exercise_version_publications p on p.exercise_version_id=v.id "
                + "where v.exercise_id=? and v.id=?",
            exerciseId,
            versionId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<Map<String, Object>> listHints() {
    return db.queryForList(
        "select id,exercise_version_id,level,hint_type,hint_content::text content_json,source,status "
            + "from aitutor.exercise_hints order by exercise_version_id,level");
  }

  public List<Map<String, Object>> listHintsForExercise(long exerciseId) {
    return db.queryForList(
        "select h.id,h.exercise_version_id,h.level,h.hint_type,h.hint_content::text content_json,h.source,h.status "
            + "from aitutor.exercise_hints h "
            + "join aitutor.exercise_versions v on v.id=h.exercise_version_id "
            + "where v.exercise_id=? order by h.exercise_version_id,h.level",
        exerciseId);
  }

  public List<Map<String, Object>> listSkillLinks() {
    return db.queryForList(
        "select es.exercise_id,s.id skill_id,s.code skill_code,s.name skill_name,es.weight "
            + "from aitutor.exercise_skills es join aitutor.skills s on s.id=es.skill_id "
            + "order by es.exercise_id,s.code");
  }

  public List<Map<String, Object>> listLessonLinks() {
    return db.queryForList(
        "select le.exercise_id,l.id lesson_id,l.code lesson_code,l.title lesson_title,t.name topic_name,le.order_index "
            + "from aitutor.lesson_exercises le "
            + "join aitutor.lessons l on l.id=le.lesson_id "
            + "join aitutor.topics t on t.id=l.topic_id "
            + "order by le.exercise_id,t.order_index,l.order_index,le.order_index");
  }

  public List<Map<String, Object>> listAllSkills() {
    return db.queryForList(
        "select id,code,name from aitutor.skills where review_status<>'DEPRECATED' order by code");
  }

  public List<Map<String, Object>> listAllLessons() {
    return db.queryForList(
        "select l.id,l.code,l.title,t.name topic_name "
            + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id "
            + "where l.status<>'ARCHIVED' order by t.order_index,l.order_index,l.id");
  }

  public int countExistingSkills(List<Long> ids) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.skills where id in (" + placeholders + ")",
            Integer.class,
            ids.toArray());
    return count == null ? 0 : count;
  }

  public int countExistingLessons(List<Long> ids) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.lessons where id in (" + placeholders + ")",
            Integer.class,
            ids.toArray());
    return count == null ? 0 : count;
  }

  public long assignmentReferenceCount(long exerciseId) {
    Long count =
        db.queryForObject(
            "select (select count(*) from aitutor.assignment_items where exercise_id=?) "
                + "+ (select count(*) from aitutor.assessment_exercises where exercise_id=?) "
                + "+ (select count(*) from aitutor.recommendations where exercise_id=?)",
            Long.class,
            exerciseId,
            exerciseId,
            exerciseId);
    return count == null ? 0L : count;
  }

  public long createDraftExercise(
      String code,
      String title,
      String exerciseType,
      String difficulty,
      String instructionAudioText) {
    Long id =
        db.queryForObject(
            "insert into aitutor.exercises(code,title,exercise_type,difficulty,status,origin,instruction_audio_text) "
                + "values(?,?,?,?,'DRAFT','EDITORIAL',?) returning id",
            Long.class,
            code,
            title,
            exerciseType,
            difficulty,
            instructionAudioText);
    if (id == null) throw new IllegalStateException("Không tạo được bài tập.");
    return id;
  }

  public void updateDraftExerciseMetadata(
      long id, String title, String difficulty, String instructionAudioText) {
    db.update(
        "update aitutor.exercises set title=?,difficulty=?,instruction_audio_text=? where id=?",
        title,
        difficulty,
        instructionAudioText,
        id);
  }

  public void archiveExercise(long id) {
    db.update("update aitutor.exercises set status='ARCHIVED' where id=?", id);
  }

  public int nextVersionNumber(long exerciseId) {
    Integer next =
        db.queryForObject(
            "select coalesce(max(version_number),0)+1 from aitutor.exercise_versions where exercise_id=?",
            Integer.class,
            exerciseId);
    return next == null ? 1 : next;
  }

  public long createExerciseVersion(
      long exerciseId,
      int versionNumber,
      String questionJson,
      String answerKeyJson,
      String gradingRuleJson) {
    Long id =
        db.queryForObject(
            "insert into aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) "
                + "values(?,?,?::jsonb,?::jsonb,?::jsonb) returning id",
            Long.class,
            exerciseId,
            versionNumber,
            questionJson,
            answerKeyJson,
            gradingRuleJson);
    if (id == null) throw new IllegalStateException("Không tạo được phiên bản bài tập.");
    return id;
  }

  public void updateDraftVersion(
      long versionId, String questionJson, String answerKeyJson, String gradingRuleJson) {
    db.update(
        "update aitutor.exercise_versions set question_data=?::jsonb,answer_key=?::jsonb,grading_rule=?::jsonb "
            + "where id=?",
        questionJson,
        answerKeyJson,
        gradingRuleJson,
        versionId);
  }

  public void replaceHints(long versionId, List<Map<String, Object>> hints) {
    db.update("delete from aitutor.exercise_hints where exercise_version_id=?", versionId);
    for (var hint : hints) {
      db.update(
          "insert into aitutor.exercise_hints(exercise_version_id,level,hint_type,hint_content,source,status) "
              + "values(?,?,?,?::jsonb,'EDITORIAL','DRAFT')",
          versionId,
          hint.get("level"),
          hint.get("hintType"),
          hint.get("contentJson"));
    }
  }

  public void replaceSkills(long exerciseId, List<Long> skillIds) {
    db.update("delete from aitutor.exercise_skills where exercise_id=?", exerciseId);
    for (long skillId : skillIds) {
      db.update(
          "insert into aitutor.exercise_skills(exercise_id,skill_id,weight) values(?,?,1.000) "
              + "on conflict do nothing",
          exerciseId,
          skillId);
    }
  }

  public void replaceLessons(long exerciseId, List<Long> lessonIds) {
    db.update("delete from aitutor.lesson_exercises where exercise_id=?", exerciseId);
    for (long lessonId : lessonIds) {
      Integer nextOrder =
          db.queryForObject(
              "select coalesce(max(order_index),0)+1 from aitutor.lesson_exercises where lesson_id=?",
              Integer.class,
              lessonId);
      db.update(
          "insert into aitutor.lesson_exercises(lesson_id,exercise_id,order_index) values(?,?,?) "
              + "on conflict do nothing",
          lessonId,
          exerciseId,
          nextOrder == null ? 1 : nextOrder);
    }
  }

  public void audit(long actorId, String action, String metadataJson) {
    db.update(
        "insert into aitutor.audit_logs(actor_user_id,action,metadata) values(?,?,?::jsonb)",
        actorId,
        action,
        metadataJson);
  }
}
