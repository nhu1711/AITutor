package com.aitutor.modules.teacher.repository;

import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AssignmentLearningRepository {
  private final JdbcTemplate db;

  public AssignmentLearningRepository(JdbcTemplate db) { this.db = db; }

  public Map<String, Object> assigned(long studentId, long assignmentId, boolean lock) {
    var rows = db.queryForList("select a.id,a.classroom_id,a.title,a.assignment_type,a.status,"
        + "a.available_from,a.due_at,x.status student_status,x.completed_at,c.name classroom_name,"
        + "exists(select 1 from aitutor.recommendations r where r.assignment_id=a.id) review "
        + "from aitutor.assignment_students x join aitutor.assignments a on a.id=x.assignment_id "
        + "join aitutor.classrooms c on c.id=a.classroom_id "
        + "where x.student_id=? and x.assignment_id=?" + (lock ? " for update of x,a" : ""),
        studentId, assignmentId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public Map<String, Object> activePractice(long studentId, long exerciseId) {
    var rows = db.queryForList("select id,assignment_id from aitutor.attempts "
        + "where student_id=? and exercise_id=? and context='PRACTICE' and status='IN_PROGRESS'",
        studentId, exerciseId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public Map<String, Object> practiceItem(long assignmentId, String publicExerciseId) {
    var rows = db.queryForList("select e.id exercise_id,v.question_data->>'id' public_id,"
        + "l.id lesson_id,l.code lesson_code "
        + "from aitutor.assignment_items i join aitutor.exercises e on e.id=i.exercise_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id and v.version_number="
        + "(select max(version_number) from aitutor.exercise_versions where exercise_id=e.id) "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id "
        + "where i.assignment_id=? and v.question_data->>'id'=? and e.status='APPROVED' "
        + "and l.status='PUBLISHED' order by l.id limit 1", assignmentId, publicExerciseId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public void linkPractice(long studentId, long attemptId, long assignmentId) {
    int changed = db.update("update aitutor.attempts set assignment_id=? "
        + "where id=? and student_id=? and assignment_id is null and status='IN_PROGRESS'",
        assignmentId, attemptId, studentId);
    if (changed != 1) throw new IllegalArgumentException("Lượt làm bài không còn khả dụng.");
    markInProgress(studentId, assignmentId);
  }

  public void markInProgress(long studentId, long assignmentId) {
    db.update("update aitutor.assignment_students set status='IN_PROGRESS' "
        + "where assignment_id=? and student_id=? and status='ASSIGNED'", assignmentId, studentId);
  }

  public List<Map<String, Object>> practiceExercises(long assignmentId, long studentId) {
    return db.queryForList("select e.id exercise_id,v.question_data->>'id' public_id,"
        + "v.question_data::text question,l.code lesson_code,l.title lesson_title,"
        + "s.code skill_code,s.name skill_name,"
        + "exists (select 1 from aitutor.attempts a where a.assignment_id=i.assignment_id "
        + "and a.student_id=? and a.exercise_id=e.id and a.context='PRACTICE' "
        + "and a.status='SUBMITTED') completed,"
        + "(select a.is_correct from aitutor.attempts a where a.assignment_id=i.assignment_id "
        + "and a.student_id=? and a.exercise_id=e.id and a.context='PRACTICE' "
        + "and a.status='SUBMITTED' order by a.submitted_at desc,a.id desc limit 1) latest_correct,"
        + "(select a.id from aitutor.attempts a where a.assignment_id=i.assignment_id "
        + "and a.student_id=? and a.exercise_id=e.id and a.context='PRACTICE' "
        + "and a.status='IN_PROGRESS' order by a.id desc limit 1) active_attempt_id "
        + "from aitutor.assignment_items i join aitutor.exercises e on e.id=i.exercise_id "
        + "join lateral (select ev.id,ev.question_data from aitutor.exercise_versions ev "
        + "where ev.exercise_id=e.id order by ev.version_number desc limit 1) v on true "
        + "join lateral (select x.id,x.code,x.title from aitutor.lesson_exercises le "
        + "join aitutor.lessons x on x.id=le.lesson_id and x.status='PUBLISHED' "
        + "where le.exercise_id=e.id order by x.id limit 1) l on true "
        + "left join lateral (select sk.code,sk.name from aitutor.exercise_skills es "
        + "join aitutor.skills sk on sk.id=es.skill_id where es.exercise_id=e.id "
        + "order by sk.id limit 1) s on true "
        + "where i.assignment_id=? and e.status='APPROVED' "
        + "order by i.order_index,e.id", studentId, studentId, studentId, assignmentId);
  }

  public Map<String, Object> assessmentItem(long assignmentId) {
    var rows = db.queryForList("select a.id assessment_id,a.code,a.status,a.created_by_teacher_id "
        + "from aitutor.assignment_items i join aitutor.assessments a on a.id=i.assessment_id "
        + "where i.assignment_id=?", assignmentId);
    return rows.size() == 1 ? rows.get(0) : null;
  }

  public Map<String, Object> activeSession(long studentId, long assessmentId) {
    var rows = db.queryForList("select id,assignment_id from aitutor.assessment_sessions "
        + "where student_id=? and assessment_id=? and status='IN_PROGRESS'", studentId, assessmentId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<Map<String, Object>> assessmentQuestions(long assessmentId, String codePrefix) {
    return db.queryForList("select e.id exercise_id,v.id version_id,"
        + "s.id skill_id,s.code skill_code,l.id lesson_id,l.code lesson_code "
        + "from aitutor.assessment_exercises ae join aitutor.exercises e on e.id=ae.exercise_id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "join lateral (select ls.lesson_id from aitutor.lesson_skills ls "
        + "join aitutor.lessons x on x.id=ls.lesson_id and x.status='PUBLISHED' "
        + "where ls.skill_id=s.id order by ls.lesson_id limit 1) linked on true "
        + "join aitutor.lessons l on l.id=linked.lesson_id "
        + "join lateral (select ev.id from aitutor.exercise_versions ev "
        + "left join aitutor.exercise_version_publications p "
        + "on p.exercise_version_id=ev.id and p.exercise_id=ev.exercise_id "
        + "where ev.exercise_id=e.id order by coalesce(p.is_current,false) desc,"
        + "(p.exercise_version_id is not null) desc,ev.version_number desc limit 1) v on true "
        + "where ae.assessment_id=? and e.status='APPROVED' "
        + "and (? = '' or e.code like ?) "
        + "order by ae.order_index,e.id", assessmentId, codePrefix, codePrefix);
  }

  public long sessionCount(long studentId, long assessmentId) {
    return db.queryForObject("select count(*) from aitutor.assessment_sessions "
        + "where student_id=? and assessment_id=?", Long.class, studentId, assessmentId);
  }

  public long createSession(long assignmentId, long assessmentId, long studentId,
      long skillId, long lessonId, int attemptNumber, int totalCount) {
    return db.queryForObject("insert into aitutor.assessment_sessions(assignment_id,assessment_id,"
        + "student_id,skill_id,lesson_id,question_set_version,attempt_number,total_count) "
        + "values (?,?,?,?,?,'assignment-' || ?,?,?) returning id", Long.class,
        assignmentId, assessmentId, studentId, skillId, lessonId,
        assignmentId, attemptNumber, totalCount);
  }

  public long createVersionedSession(long assignmentId, long assessmentId, long studentId,
      long skillId, long lessonId, String questionSetVersion, int attemptNumber, int totalCount,
      long questionSetId, String policyVersion, java.math.BigDecimal maxScore) {
    return db.queryForObject("insert into aitutor.assessment_sessions(assignment_id,assessment_id,"
        + "student_id,skill_id,lesson_id,question_set_version,attempt_number,total_count,"
        + "question_set_id,policy_version,max_score) "
        + "values (?,?,?,?,?,?,?,?,?,?,?) returning id", Long.class,
        assignmentId, assessmentId, studentId, skillId, lessonId, questionSetVersion,
        attemptNumber, totalCount, questionSetId, policyVersion, maxScore);
  }

  public void addSessionQuestion(long sessionId, long exerciseId, long versionId, int order) {
    db.update("insert into aitutor.assessment_session_questions(session_id,exercise_id,"
        + "exercise_version_id,order_index) values (?,?,?,?)", sessionId, exerciseId, versionId, order);
  }

  public List<Map<String, Object>> teacherStatus(long assignmentId) {
    return db.queryForList("select u.id student_id,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,"
        + "x.status,x.completed_at,"
        + "(select count(*) from aitutor.attempts a where a.assignment_id=x.assignment_id "
        + "and a.student_id=x.student_id and a.status='SUBMITTED') attempt_count,"
        + "(select count(*) from aitutor.attempts a where a.assignment_id=x.assignment_id "
        + "and a.student_id=x.student_id and a.status='SUBMITTED' and a.is_correct) correct_count "
        + "from aitutor.assignment_students x join aitutor.users u on u.id=x.student_id "
        + "where x.assignment_id=? order by coalesce(nullif(btrim(u.full_name),''),u.username),u.id", assignmentId);
  }
}
