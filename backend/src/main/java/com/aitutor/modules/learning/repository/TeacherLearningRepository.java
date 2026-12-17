package com.aitutor.modules.learning.repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class TeacherLearningRepository {
  private final JdbcTemplate db;

  public TeacherLearningRepository(JdbcTemplate db) { this.db = db; }

  public boolean activeTeacher(long teacherId) {
    return !db.queryForList("select 1 from aitutor.users where id=? and role='TEACHER' "
        + "and status='ACTIVE' and email_verified_at is not null "
        + "and teacher_approval_status='APPROVED'", teacherId).isEmpty();
  }

  public boolean teaches(long teacherId, long studentId) {
    return !db.queryForList("select 1 from aitutor.classrooms c "
        + "join aitutor.classroom_students cs on cs.classroom_id=c.id "
        + "join aitutor.users s on s.id=cs.student_id "
        + "where c.teacher_id=? and cs.student_id=? and s.role='STUDENT'", teacherId, studentId).isEmpty();
  }

  public List<Map<String, Object>> skills(long studentId) {
    return db.queryForList("select s.id,s.code,s.name,coalesce(m.mastery_level,'NOT_STARTED') mastery_level "
        + "from aitutor.skills s join aitutor.users u on u.id=? "
        + "left join aitutor.mastery m on m.student_id=u.id and m.skill_id=s.id "
        + "where s.review_status='APPROVED' and (s.grade_id=u.grade_id "
        + "or exists (select 1 from aitutor.classroom_students cs join aitutor.classrooms c "
        + "on c.id=cs.classroom_id where cs.student_id=u.id and c.grade_id=s.grade_id) "
        + "or exists (select 1 from aitutor.attempts a join aitutor.exercise_skills es "
        + "on es.exercise_id=a.exercise_id where a.student_id=u.id and es.skill_id=s.id) "
        + "or exists (select 1 from aitutor.assessment_sessions x "
        + "where x.student_id=u.id and x.skill_id=s.id)) order by s.code", studentId);
  }

  public Map<String, Object> practiceMetrics(long studentId, long skillId) {
    return practiceMetrics(studentId, skillId, null, null);
  }

  /** Practice metrics for an optional period; {@code to} is exclusive. */
  public Map<String, Object> practiceMetrics(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForMap("select count(*) attempts, "
        + "count(*) filter (where a.is_correct=true) correct, "
        + "coalesce(sum(a.hint_count),0) hints, "
        + "coalesce(sum((select count(*) from aitutor.hint_usages h where h.attempt_id=a.id "
        + "and h.source='AI')),0) ai_support from aitutor.attempts a "
        + "join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
        + "where a.student_id=? and es.skill_id=? and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and (?::timestamptz is null or a.submitted_at>=?) and (?::timestamptz is null or a.submitted_at<?)",
        studentId, skillId, ts(from), ts(from), ts(to), ts(to));
  }

  public List<Map<String, Object>> sessions(long studentId, long skillId) {
    return sessions(studentId, skillId, null, null);
  }

  public List<Map<String, Object>> sessions(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForList("select id,attempt_number,correct_count,total_count,started_at,completed_at "
        + "from aitutor.assessment_sessions where student_id=? and skill_id=? and status='COMPLETED' "
        + "and (?::timestamptz is null or completed_at>=?) and (?::timestamptz is null or completed_at<?) "
        + "order by completed_at desc,id desc", studentId, skillId, ts(from), ts(from), ts(to), ts(to));
  }

  public List<Map<String, Object>> practiceAttempts(long studentId, long skillId) {
    return practiceAttempts(studentId, skillId, null, null);
  }

  public List<Map<String, Object>> practiceAttempts(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForList("select a.id,e.code exercise_code,v.version_number,a.context,a.attempt_number,"
        + "a.is_correct,a.hint_count,a.started_at,a.submitted_at,"
        + "(select count(*) from aitutor.hint_usages h where h.attempt_id=a.id and h.source='AI') ai_support_count "
        + "from aitutor.attempts a join aitutor.exercises e on e.id=a.exercise_id "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id "
        + "join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
        + "where a.student_id=? and es.skill_id=? and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and (?::timestamptz is null or a.submitted_at>=?) and (?::timestamptz is null or a.submitted_at<?) "
        + "order by a.submitted_at desc,a.id desc", studentId, skillId, ts(from), ts(from), ts(to), ts(to));
  }

  public List<Map<String, Object>> assessmentAttempts(long studentId, long skillId) {
    return assessmentAttempts(studentId, skillId, null, null);
  }

  public List<Map<String, Object>> assessmentAttempts(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForList("select a.id,e.code exercise_code,v.version_number,a.context,a.attempt_number,"
        + "a.is_correct,a.hint_count,a.started_at,a.submitted_at,a.assessment_session_id "
        + "from aitutor.attempts a join aitutor.assessment_sessions x on x.id=a.assessment_session_id "
        + "join aitutor.exercises e on e.id=a.exercise_id "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id "
        + "where x.student_id=? and x.skill_id=? and x.status='COMPLETED' and a.status='SUBMITTED' "
        + "and (?::timestamptz is null or x.completed_at>=?) and (?::timestamptz is null or x.completed_at<?) "
        + "order by x.completed_at desc,a.id", studentId, skillId, ts(from), ts(from), ts(to), ts(to));
  }

  public List<Map<String, Object>> errors(long studentId, long skillId) {
    return errors(studentId, skillId, null, null);
  }

  /** Error evidence from valid Attempts submitted within an optional period (BR-08). */
  public List<Map<String, Object>> errors(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForList("select et.code,et.name,count(*) occurrences,max(ee.detected_at) last_observed_at "
        + "from aitutor.error_evidences ee join aitutor.error_types et on et.id=ee.error_type_id "
        + "join aitutor.attempts a on a.id=ee.attempt_id "
        + "left join aitutor.assessment_sessions x on x.id=a.assessment_session_id "
        + "where a.student_id=? and ((a.context='PRACTICE' and exists "
        + "(select 1 from aitutor.exercise_skills es where es.exercise_id=a.exercise_id and es.skill_id=?)) "
        + "or (a.context='ASSESSMENT' and x.skill_id=? and x.status='COMPLETED')) "
        + "and (?::timestamptz is null or a.submitted_at>=?) and (?::timestamptz is null or a.submitted_at<?) "
        + "group by et.code,et.name order by occurrences desc,et.code", studentId, skillId, skillId,
        ts(from), ts(from), ts(to), ts(to));
  }

  private static Timestamp ts(Instant value) { return value == null ? null : Timestamp.from(value); }
}
