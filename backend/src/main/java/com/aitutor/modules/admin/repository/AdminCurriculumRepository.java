package com.aitutor.modules.admin.repository;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminCurriculumRepository {
  private final JdbcTemplate db;

  public AdminCurriculumRepository(JdbcTemplate db) {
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

  public List<Map<String, Object>> listGrades() {
    return db.queryForList(
        "select id,grade_number,name from aitutor.grades order by grade_number,id");
  }

  public boolean gradeExists(long gradeId) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.grades where id=?)", Boolean.class, gradeId));
  }

  public List<Map<String, Object>> listSubjects() {
    return db.queryForList(
        "select id,code,name,description,status from aitutor.subjects order by code,id");
  }

  public Map<String, Object> findSubject(long id) {
    var rows =
        db.queryForList(
            "select id,code,name,description,status from aitutor.subjects where id=?", id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean subjectCodeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.subjects where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public List<Map<String, Object>> listGradeSubjects() {
    return db.queryForList(
        "select grade_id,subject_id from aitutor.grade_subjects order by subject_id,grade_id");
  }

  public void ensureGradeSubject(long gradeId, long subjectId) {
    db.update(
        "insert into aitutor.grade_subjects(grade_id,subject_id) values(?,?) on conflict do nothing",
        gradeId,
        subjectId);
  }

  public long gradeSubjectReferenceCount(long gradeId, long subjectId) {
    Long count =
        db.queryForObject(
            "select (select count(*) from aitutor.topics where grade_id=? and subject_id=?) "
                + "+ (select count(*) from aitutor.learning_outcomes where grade_id=? and subject_id=?) "
                + "+ (select count(*) from aitutor.skills where grade_id=? and subject_id=?)",
            Long.class,
            gradeId,
            subjectId,
            gradeId,
            subjectId,
            gradeId,
            subjectId);
    return count == null ? 0L : count;
  }

  public void deleteGradeSubject(long gradeId, long subjectId) {
    db.update(
        "delete from aitutor.grade_subjects where grade_id=? and subject_id=?",
        gradeId,
        subjectId);
  }

  public long createSubject(String code, String name, String description) {
    Long id =
        db.queryForObject(
            "insert into aitutor.subjects(code,name,description,status) values(?,?,?,'ACTIVE') returning id",
            Long.class,
            code,
            name,
            description);
    if (id == null) throw new IllegalStateException("Không tạo được môn học.");
    return id;
  }

  public void updateSubject(long id, String name, String description, String status) {
    db.update(
        "update aitutor.subjects set name=?,description=?,status=? where id=?",
        name,
        description,
        status,
        id);
  }

  public List<Map<String, Object>> listTopics() {
    return db.queryForList(
        "select t.id,t.grade_id,g.name grade_name,t.subject_id,s.code subject_code,s.name subject_name,"
            + "t.code,t.name,t.description,t.order_index,t.status "
            + "from aitutor.topics t "
            + "join aitutor.grades g on g.id=t.grade_id "
            + "join aitutor.subjects s on s.id=t.subject_id "
            + "order by g.grade_number,s.code,t.order_index,t.id");
  }

  public Map<String, Object> findTopic(long id) {
    var rows =
        db.queryForList(
            "select t.id,t.grade_id,g.name grade_name,t.subject_id,s.code subject_code,s.name subject_name,"
                + "t.code,t.name,t.description,t.order_index,t.status "
                + "from aitutor.topics t "
                + "join aitutor.grades g on g.id=t.grade_id "
                + "join aitutor.subjects s on s.id=t.subject_id "
                + "where t.id=?",
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean topicCodeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.topics where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public long createTopic(
      long gradeId,
      long subjectId,
      String code,
      String name,
      String description,
      int orderIndex,
      String status) {
    Long id =
        db.queryForObject(
            "insert into aitutor.topics(grade_id,subject_id,code,name,description,order_index,status) "
                + "values(?,?,?,?,?,?,?) returning id",
            Long.class,
            gradeId,
            subjectId,
            code,
            name,
            description,
            orderIndex,
            status);
    if (id == null) throw new IllegalStateException("Không tạo được chủ đề.");
    return id;
  }

  public void updateTopic(long id, String name, String description, int orderIndex, String status) {
    db.update(
        "update aitutor.topics set name=?,description=?,order_index=?,status=? where id=?",
        name,
        description,
        orderIndex,
        status,
        id);
  }

  public List<Map<String, Object>> listOutcomes() {
    return db.queryForList(
        "select id,grade_id,subject_id,code,description,source_document,source_page "
            + "from aitutor.learning_outcomes order by code,id");
  }

  public Map<String, Object> findOutcome(long id) {
    var rows =
        db.queryForList(
            "select id,grade_id,subject_id,code,description,source_document,source_page "
                + "from aitutor.learning_outcomes where id=?",
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean outcomeCodeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.learning_outcomes where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public long createOutcome(
      long gradeId,
      long subjectId,
      String code,
      String description,
      String sourceDocument,
      String sourcePage) {
    Long id =
        db.queryForObject(
            "insert into aitutor.learning_outcomes(grade_id,subject_id,code,description,source_document,source_page) "
                + "values(?,?,?,?,?,?) returning id",
            Long.class,
            gradeId,
            subjectId,
            code,
            description,
            sourceDocument,
            sourcePage);
    if (id == null) throw new IllegalStateException("Không tạo được chuẩn đầu ra.");
    return id;
  }

  public void updateOutcome(
      long id, String description, String sourceDocument, String sourcePage) {
    db.update(
        "update aitutor.learning_outcomes set description=?,source_document=?,source_page=? where id=?",
        description,
        sourceDocument,
        sourcePage,
        id);
  }

  public List<Map<String, Object>> listSkills() {
    return db.queryForList(
        "select id,grade_id,subject_id,code,name,description,observable_indicator,evidence_example,review_status "
            + "from aitutor.skills order by code,id");
  }

  public Map<String, Object> findSkill(long id) {
    var rows =
        db.queryForList(
            "select id,grade_id,subject_id,code,name,description,observable_indicator,evidence_example,review_status "
                + "from aitutor.skills where id=?",
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean skillCodeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.skills where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public List<Map<String, Object>> listOutcomeSkills() {
    return db.queryForList(
        "select skill_id,outcome_id from aitutor.outcome_skills order by skill_id,outcome_id");
  }

  public List<Map<String, Object>> listSkillPrerequisites() {
    return db.queryForList(
        "select skill_id,prerequisite_skill_id from aitutor.skill_prerequisites order by skill_id,prerequisite_skill_id");
  }

  public int countExistingOutcomes(List<Long> ids) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.learning_outcomes where id in (" + placeholders + ")",
            Integer.class,
            ids.toArray());
    return count == null ? 0 : count;
  }

  public int countExistingOutcomesInScope(List<Long> ids, long gradeId, long subjectId) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    var args = new Object[ids.size() + 2];
    args[0] = gradeId;
    args[1] = subjectId;
    for (int i = 0; i < ids.size(); i++) args[i + 2] = ids.get(i);
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.learning_outcomes where grade_id=? and subject_id=? and id in ("
                + placeholders
                + ")",
            Integer.class,
            args);
    return count == null ? 0 : count;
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

  public int countExistingSkillsInScope(List<Long> ids, long gradeId, long subjectId) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    var args = new Object[ids.size() + 2];
    args[0] = gradeId;
    args[1] = subjectId;
    for (int i = 0; i < ids.size(); i++) args[i + 2] = ids.get(i);
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.skills where grade_id=? and subject_id=? and id in ("
                + placeholders
                + ")",
            Integer.class,
            args);
    return count == null ? 0 : count;
  }

  public long createSkill(
      long gradeId,
      long subjectId,
      String code,
      String name,
      String description,
      String observableIndicator,
      String evidenceExample,
      String reviewStatus) {
    Long id =
        db.queryForObject(
            "insert into aitutor.skills(grade_id,subject_id,code,name,description,"
                + "observable_indicator,evidence_example,review_status) "
                + "values(?,?,?,?,?,?,?,?) returning id",
            Long.class,
            gradeId,
            subjectId,
            code,
            name,
            description,
            observableIndicator,
            evidenceExample,
            reviewStatus);
    if (id == null) throw new IllegalStateException("Không tạo được kỹ năng.");
    return id;
  }

  public void updateSkill(
      long id,
      String name,
      String description,
      String observableIndicator,
      String evidenceExample,
      String reviewStatus) {
    db.update(
        "update aitutor.skills set name=?,description=?,observable_indicator=?,"
            + "evidence_example=?,review_status=? where id=?",
        name,
        description,
        observableIndicator,
        evidenceExample,
        reviewStatus,
        id);
  }

  public void replaceOutcomeSkills(long skillId, List<Long> outcomeIds) {
    db.update("delete from aitutor.outcome_skills where skill_id=?", skillId);
    for (long outcomeId : outcomeIds) {
      db.update(
          "insert into aitutor.outcome_skills(outcome_id,skill_id) values(?,?) on conflict do nothing",
          outcomeId,
          skillId);
    }
  }

  public void replaceSkillPrerequisites(long skillId, List<Long> prerequisiteIds) {
    db.update("delete from aitutor.skill_prerequisites where skill_id=?", skillId);
    for (long prereqId : prerequisiteIds) {
      db.update(
          "insert into aitutor.skill_prerequisites(skill_id,prerequisite_skill_id) values(?,?) on conflict do nothing",
          skillId,
          prereqId);
    }
  }

  public List<Map<String, Object>> listLessons() {
    return db.queryForList(
        "select l.id,l.topic_id,t.code topic_code,t.name topic_name,l.code,l.title,"
            + "l.description,l.order_index,l.status,l.version "
            + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id "
            + "order by t.order_index,l.order_index,l.id");
  }

  public Map<String, Object> findLesson(long id) {
    var rows =
        db.queryForList(
            "select l.id,l.topic_id,t.grade_id,t.subject_id,t.code topic_code,t.name topic_name,"
                + "l.code,l.title,l.description,l.order_index,l.status,l.version "
                + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id where l.id=?",
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean lessonHasHistoricalData(long lessonId) {
    Long count =
        db.queryForObject(
            "select (select count(*) from aitutor.attempts where lesson_id=?) "
                + "+ (select count(*) from aitutor.learning_events where lesson_id=?) "
                + "+ (select count(*) from aitutor.assignment_items where lesson_id=?) "
                + "+ (select count(*) from aitutor.recommendations where lesson_id=?) "
                + "+ (select count(*) from aitutor.assessment_question_sets where lesson_id=?)",
            Long.class,
            lessonId,
            lessonId,
            lessonId,
            lessonId,
            lessonId);
    return count != null && count > 0;
  }

  public boolean lessonCodeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.lessons where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public List<Map<String, Object>> listLessonSkills() {
    return db.queryForList(
        "select ls.lesson_id,s.id skill_id,s.code skill_code,s.name skill_name,ls.role "
            + "from aitutor.lesson_skills ls join aitutor.skills s on s.id=ls.skill_id "
            + "order by ls.lesson_id,case ls.role when 'PRIMARY' then 0 else 1 end,s.code");
  }

  public List<Long> lockedLessonSkillIds(long lessonId) {
    return db.queryForList(
        "select distinct skill_id from aitutor.assessment_question_sets where lesson_id=?",
        Long.class,
        lessonId);
  }

  public long createLesson(
      long topicId,
      String code,
      String title,
      String description,
      int orderIndex,
      String status) {
    Long id =
        db.queryForObject(
            "insert into aitutor.lessons(topic_id,code,title,description,order_index,status) "
                + "values(?,?,?,?,?,?) returning id",
            Long.class,
            topicId,
            code,
            title,
            description,
            orderIndex,
            status);
    if (id == null) throw new IllegalStateException("Không tạo được bài học.");
    return id;
  }

  public void updateLesson(
      long id,
      long topicId,
      String title,
      String description,
      int orderIndex,
      String status,
      boolean bumpVersion) {
    db.update(
        "update aitutor.lessons set topic_id=?,title=?,description=?,order_index=?,status=?,"
            + "version=case when ? then version+1 else version end where id=?",
        topicId,
        title,
        description,
        orderIndex,
        status,
        bumpVersion,
        id);
  }

  public void replaceLessonSkills(long lessonId, Map<Long, String> skillRoles) {
    var existing =
        db.queryForList(
            "select skill_id from aitutor.lesson_skills where lesson_id=?", Long.class, lessonId);
    for (long oldSkillId : existing) {
      if (!skillRoles.containsKey(oldSkillId)) {
        db.update(
            "delete from aitutor.lesson_skills where lesson_id=? and skill_id=?",
            lessonId,
            oldSkillId);
      }
    }
    for (var entry : skillRoles.entrySet()) {
      db.update(
          "insert into aitutor.lesson_skills(lesson_id,skill_id,role) values(?,?,?) "
              + "on conflict(lesson_id,skill_id) do update set role=excluded.role",
          lessonId,
          entry.getKey(),
          entry.getValue());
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
