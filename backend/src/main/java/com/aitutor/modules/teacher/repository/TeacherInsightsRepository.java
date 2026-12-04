package com.aitutor.modules.teacher.repository;

import java.sql.Timestamp;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class TeacherInsightsRepository {
  private final JdbcTemplate db;

  public TeacherInsightsRepository(JdbcTemplate db) { this.db = db; }

  public boolean ownsClass(long teacherId, long classroomId) {
    return !db.queryForList("select 1 from aitutor.classrooms where id=? and teacher_id=?",
        classroomId, teacherId).isEmpty();
  }

  public List<Map<String, Object>> classProgress(long classroomId) {
    return db.queryForList("with mastery_by_student as ("
        + "select m.student_id,count(*) filter(where m.mastery_level='MASTERED') mastered,"
        + "count(*) filter(where m.mastery_level in ('DEVELOPING','NEARLY_MASTERED')) developing,"
        + "count(*) filter(where m.last_assessed_at is not null) assessed from aitutor.mastery m "
        + "join aitutor.skills sk on sk.id=m.skill_id join aitutor.classrooms scope on scope.grade_id=sk.grade_id "
        + "where scope.id=? group by m.student_id),"
        + "work_by_student as (select ast.student_id,count(*) assigned,"
        + "count(*) filter(where ast.status='COMPLETED') completed from aitutor.assignment_students ast "
        + "join aitutor.assignments a on a.id=ast.assignment_id where a.classroom_id=? group by ast.student_id),"
        + "assessment_by_student as (select x.student_id,round(100.0*sum(x.correct_count)::numeric/nullif(sum(x.total_count),0)) accuracy "
        + "from aitutor.assessment_sessions x join aitutor.skills sk on sk.id=x.skill_id "
        + "join aitutor.classrooms scope on scope.grade_id=sk.grade_id where x.status='COMPLETED' and scope.id=? group by x.student_id) "
        + "select u.id student_id,u.username,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,coalesce(m.mastered,0) mastered,"
        + "coalesce(m.developing,0) developing,coalesce(m.assessed,0) assessed,"
        + "coalesce(w.assigned,0) assigned,coalesce(w.completed,0) completed,x.accuracy "
        + "from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id "
        + "left join mastery_by_student m on m.student_id=u.id left join work_by_student w on w.student_id=u.id "
        + "left join assessment_by_student x on x.student_id=u.id where cs.classroom_id=? order by coalesce(nullif(btrim(u.full_name),''),u.username),u.id",
        classroomId, classroomId, classroomId, classroomId);
  }

  public List<Map<String, Object>> evidenceGroups(long classroomId) {
    return db.queryForList("select sk.code skill_code,et.code error_code,et.name error_name,"
        + "count(*) occurrences,count(distinct a.student_id) affected_students,"
        + "max(ee.detected_at) last_observed_at from aitutor.classroom_students cs "
        + "join aitutor.attempts a on a.student_id=cs.student_id and a.status='SUBMITTED' "
        + "join aitutor.error_evidences ee on ee.attempt_id=a.id "
        + "join aitutor.error_types et on et.id=ee.error_type_id "
        + "left join aitutor.assessment_sessions x on x.id=a.assessment_session_id "
        + "left join aitutor.exercise_skills es on es.exercise_id=a.exercise_id and a.context='PRACTICE' "
        + "join aitutor.skills sk on sk.id=case when a.context='ASSESSMENT' then x.skill_id else es.skill_id end "
        + "where cs.classroom_id=? and (a.context='PRACTICE' or (a.context='ASSESSMENT' and x.status='COMPLETED')) "
        + "group by sk.code,et.code,et.name order by occurrences desc,sk.code,et.code", classroomId);
  }

  public List<Map<String, Object>> evidenceStudents(long classroomId, String skillCode, String errorCode) {
    return db.queryForList("select u.id student_id,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,"
        + "count(*) occurrences,count(distinct a.id) attempt_count,"
        + "max(ee.detected_at) last_observed_at "
        + "from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id "
        + "join aitutor.attempts a on a.student_id=u.id and a.status='SUBMITTED' "
        + "join aitutor.error_evidences ee on ee.attempt_id=a.id "
        + "join aitutor.error_types et on et.id=ee.error_type_id and et.code=? "
        + "left join aitutor.assessment_sessions x on x.id=a.assessment_session_id "
        + "left join aitutor.exercise_skills es on es.exercise_id=a.exercise_id and a.context='PRACTICE' "
        + "join aitutor.skills sk on sk.id=case when a.context='ASSESSMENT' then x.skill_id else es.skill_id end and sk.code=? "
        + "where cs.classroom_id=? and (a.context='PRACTICE' or (a.context='ASSESSMENT' and x.status='COMPLETED')) "
        + "group by u.id,coalesce(nullif(btrim(u.full_name),''),u.username) "
        + "order by occurrences desc,coalesce(nullif(btrim(u.full_name),''),u.username),u.id", errorCode, skillCode, classroomId);
  }

  public boolean studentInClass(long classroomId, long studentId) {
    return !db.queryForList("select 1 from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id "
        + "where cs.classroom_id=? and cs.student_id=? and u.role='STUDENT'", classroomId, studentId).isEmpty();
  }

  public List<Map<String, Object>> evidenceOccurrences(long classroomId, long studentId,
      String skillCode, String errorCode) {
    return db.queryForList("select ee.id evidence_id,a.id attempt_id,sk.code skill_code,et.code error_code,"
        + "et.name error_name,ee.description,ee.confidence,ee.detected_at observed_at,e.code exercise_code,"
        + "e.title exercise_title,v.version_number exercise_version,a.context,a.attempt_number,a.started_at,a.submitted_at "
        + "from aitutor.classroom_students cs join aitutor.users student on student.id=cs.student_id "
        + "and student.role='STUDENT' join aitutor.attempts a on a.student_id=cs.student_id "
        + "and a.status='SUBMITTED' join aitutor.error_evidences ee on ee.attempt_id=a.id "
        + "join aitutor.error_types et on et.id=ee.error_type_id "
        + "left join aitutor.assessment_sessions x on x.id=a.assessment_session_id "
        + "left join aitutor.exercise_skills es on es.exercise_id=a.exercise_id and a.context='PRACTICE' "
        + "join aitutor.skills sk on sk.id=case when a.context='ASSESSMENT' then x.skill_id else es.skill_id end "
        + "join aitutor.exercises e on e.id=a.exercise_id "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id and v.exercise_id=a.exercise_id "
        + "where cs.classroom_id=? and cs.student_id=? and sk.code=? and et.code=? "
        + "and (a.context='PRACTICE' or (a.context='ASSESSMENT' and x.status='COMPLETED')) "
        + "order by ee.detected_at desc,ee.id desc", classroomId, studentId, skillCode, errorCode);
  }

  public List<Map<String, Object>> recommendationSignals(long classroomId) {
    return db.queryForList("select cs.classroom_id,cs.student_id,"
        + "coalesce(nullif(btrim(u.full_name),''),u.username) full_name,s.id skill_id,s.code skill_code,s.name skill_name,"
        + "coalesce(m.mastery_level,'NOT_STARTED') mastery_level,coalesce(ev.evidence_attempt_count,0) evidence_attempt_count,"
        + "ev.last_observed_at,coalesce(ev.error_codes,'') error_codes,coalesce(ev.error_name,'') error_name,"
        + "ex.id exercise_id,ex.title exercise_title "
        + "from aitutor.classroom_students cs join aitutor.classrooms c on c.id=cs.classroom_id "
        + "join aitutor.users u on u.id=cs.student_id join aitutor.skills s on s.review_status='APPROVED' "
        + "and s.grade_id=c.grade_id left join aitutor.mastery m on m.student_id=u.id and m.skill_id=s.id "
        + "left join lateral (select pattern.attempt_count evidence_attempt_count,pattern.last_observed_at,"
        + "pattern.error_code error_codes,pattern.error_name from (select et.code error_code,et.name error_name,"
        + "count(distinct a.id) attempt_count,"
        + "max(ee.detected_at) last_observed_at from aitutor.error_evidences ee "
        + "join aitutor.error_types et on et.id=ee.error_type_id join aitutor.attempts a on a.id=ee.attempt_id "
        + "left join aitutor.assessment_sessions x on x.id=a.assessment_session_id where a.student_id=cs.student_id "
        + "and a.status='SUBMITTED' and ((a.context='PRACTICE' and exists(select 1 from aitutor.exercise_skills es where es.exercise_id=a.exercise_id and es.skill_id=s.id)) "
        + "or (a.context='ASSESSMENT' and x.skill_id=s.id and x.status='COMPLETED')) group by et.code,et.name) pattern "
        + "where pattern.attempt_count>=2 order by pattern.attempt_count desc,pattern.last_observed_at desc,pattern.error_code limit 1) ev on true "
        + "left join lateral (select e.id,e.title from aitutor.exercises e join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "where es.skill_id=s.id and e.status='APPROVED' and exists(select 1 from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where le.exercise_id=e.id and l.status='PUBLISHED') "
        + "order by e.id limit 1) ex on true where cs.classroom_id=? "
        + "order by coalesce(nullif(btrim(u.full_name),''),u.username),s.code", classroomId);
  }

  public List<Map<String, Object>> exerciseChoices(long skillId) {
    return db.queryForList("select distinct e.id,e.title from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id where es.skill_id=? and e.status='APPROVED' "
        + "and exists(select 1 from aitutor.lesson_exercises le join aitutor.lessons l on l.id=le.lesson_id "
        + "where le.exercise_id=e.id and l.status='PUBLISHED') order by e.title,e.id", skillId);
  }

  public void insertRecommendation(String key, long teacherId, long classroomId, long studentId,
      long skillId, long exerciseId, String reason, int evidenceAttemptCount, String masteryLevel,
      java.time.Instant observedAt) {
    db.update("insert into aitutor.recommendations(student_id,skill_id,reason,recommendation_type,exercise_id,"
        + "priority,status,teacher_id,classroom_id,recommendation_key,source_evidence_count,source_mastery_level,evidence_observed_at) "
        + "values(?,?,?,'REVIEW',?,2,'PENDING',?,?,?,?,?,?) on conflict do nothing",
        studentId, skillId, reason, exerciseId, teacherId, classroomId, key, evidenceAttemptCount,
        masteryLevel, Timestamp.from(observedAt));
  }

  public List<Map<String, Object>> recommendations(long teacherId, long classroomId) {
    return db.queryForList("select r.id,r.student_id,coalesce(nullif(btrim(u.full_name),''),u.username) student_name,"
        + "s.id skill_id,s.code skill_code,s.name skill_name,"
        + "r.recommendation_type,r.reason,r.exercise_id,ex.title exercise_title,r.status,r.assignment_id,"
        + "r.source_evidence_count,r.source_mastery_level,r.evidence_observed_at "
        + "from aitutor.recommendations r join aitutor.users u on u.id=r.student_id "
        + "left join aitutor.skills s on s.id=r.skill_id left join aitutor.exercises ex on ex.id=r.exercise_id "
        + "where r.teacher_id=? and r.classroom_id=? order by case r.status when 'PENDING' then 0 else 1 end,r.created_at desc,r.id desc",
        teacherId, classroomId);
  }

  public Map<String, Object> recommendationForUpdate(long teacherId, long recommendationId) {
    var rows = db.queryForList("select id,student_id,skill_id,exercise_id,classroom_id,status,assignment_id "
        + "from aitutor.recommendations where teacher_id=? and id=? for update", teacherId, recommendationId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public void review(long recommendationId, String status, Long assignmentId) {
    db.update("update aitutor.recommendations set status=?,assignment_id=?,reviewed_at=now() where id=?",
        status, assignmentId, recommendationId);
  }
}
