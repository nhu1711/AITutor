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

  public List<Map<String, Object>> attemptReview(long studentId, long attemptId) {
    return db.queryForList("select a.id,a.student_id,e.title exercise_title,a.context,"
        + "a.attempt_number,a.is_correct,a.submitted_at,"
        + "v.question_data::text question_json,a.answer_data::text answer_json,"
        + "v.answer_key::text correct_answer_json "
        + "from aitutor.attempts a join aitutor.exercises e on e.id=a.exercise_id "
        + "join aitutor.exercise_versions v on v.id=a.exercise_version_id "
        + "left join aitutor.assessment_sessions x on x.id=a.assessment_session_id "
        + "where a.id=? and a.student_id=? and a.status='SUBMITTED' "
        + "and (a.context='PRACTICE' or x.status='COMPLETED')", attemptId, studentId);
  }

  public List<Map<String, Object>> attemptHints(long attemptId) {
    return db.queryForList("select source,displayed_content::text content_json,requested_at "
        + "from aitutor.hint_usages where attempt_id=? order by level,id", attemptId);
  }

  public boolean hasApprovedSkillInClass(long classroomId, String skillCode) {
    return !db.queryForList("select 1 from aitutor.classrooms c join aitutor.skills s "
        + "on s.grade_id=c.grade_id where c.id=? and s.code=? and s.review_status='APPROVED'",
        classroomId, skillCode).isEmpty();
  }

  public List<Map<String, Object>> classProgress(long classroomId, String skillCode,
      String activity, java.time.Instant from, java.time.Instant toExclusive) {
    Timestamp fromTimestamp = from == null ? null : Timestamp.from(from);
    Timestamp toTimestamp = toExclusive == null ? null : Timestamp.from(toExclusive);
    return db.queryForList("with filters as (select ?::varchar skill_code,?::varchar activity,"
        + "?::timestamptz from_at,?::timestamptz to_before), mastery_by_student as ("
        + "select m.student_id,count(*) filter(where m.mastery_level='MASTERED') mastered,"
        + "count(*) filter(where m.mastery_level in ('DEVELOPING','NEARLY_MASTERED')) developing,"
        + "count(*) filter(where m.last_assessed_at is not null) assessed from aitutor.mastery m "
        + "join aitutor.skills sk on sk.id=m.skill_id join aitutor.classrooms scope on scope.grade_id=sk.grade_id "
        + "cross join filters f where scope.id=? and (f.skill_code is null or sk.code=f.skill_code) "
        + "group by m.student_id),"
        + "work_by_student as (select ast.student_id,count(*) assigned,"
        + "count(*) filter(where ast.status='COMPLETED') completed from aitutor.assignment_students ast "
        + "join aitutor.assignments a on a.id=ast.assignment_id cross join filters f where a.classroom_id=? "
        // Work that is still a draft or not open yet is not owed by the student, so it does not
        // count towards assigned/completed work.
        + "and a.status in ('PUBLISHED','CLOSED') and (a.available_from is null or a.available_from<=now()) "
        + "and (f.activity is null or (f.activity='ASSESSMENT' and a.assignment_type='ASSESSMENT') "
        + "or (f.activity='PRACTICE' and a.assignment_type in ('PRACTICE','REMEDIAL','ENRICHMENT'))) "
        + "and (f.from_at is null or a.assigned_at>=f.from_at) and (f.to_before is null or a.assigned_at<f.to_before) "
        + "and (f.skill_code is null or exists(select 1 from aitutor.assignment_items ai "
        + "where ai.assignment_id=a.id and (exists(select 1 from aitutor.exercise_skills es "
        + "join aitutor.skills s on s.id=es.skill_id where es.exercise_id=ai.exercise_id and s.code=f.skill_code) "
        + "or exists(select 1 from aitutor.assessment_exercises ae join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
        + "join aitutor.skills s on s.id=es.skill_id where ae.assessment_id=ai.assessment_id and s.code=f.skill_code) "
        + "or exists(select 1 from aitutor.lesson_skills ls join aitutor.skills s on s.id=ls.skill_id "
        + "where ls.lesson_id=ai.lesson_id and s.code=f.skill_code) "
        + "or exists(select 1 from aitutor.material_skills ms join aitutor.skills s on s.id=ms.skill_id "
        + "where ms.material_id=ai.material_id and s.code=f.skill_code)))) group by ast.student_id),"
        + "assessment_by_student as (select x.student_id,round(100.0*sum(x.correct_count)::numeric/nullif(sum(x.total_count),0)) accuracy "
        + "from aitutor.assessment_sessions x join aitutor.skills sk on sk.id=x.skill_id "
        + "join aitutor.classrooms scope on scope.grade_id=sk.grade_id cross join filters f "
        + "where x.status='COMPLETED' and scope.id=? and (f.activity is null or f.activity='ASSESSMENT') "
        + "and (f.skill_code is null or sk.code=f.skill_code) "
        + "and (f.from_at is null or x.completed_at>=f.from_at) and (f.to_before is null or x.completed_at<f.to_before) "
        + "group by x.student_id),"
        // Assisted Practice (hints and AI Tutor allowed, BR-05) is reported separately from
        // independent Assessment accuracy (BR-06/BR-09). AI Tutor support is the subset of
        // hint_usages recorded with source='AI' by the AI Tutor module.
        + "practice_by_student as (select a.student_id,count(distinct a.id) practice_attempts,"
        + "count(distinct a.id) filter(where a.is_correct) practice_correct,"
        + "coalesce(sum(a.hint_count) filter(where a.first_skill),0) hint_uses,"
        + "coalesce(sum(a.ai_uses) filter(where a.first_skill),0) ai_support_uses from ("
        + "select a.id,a.student_id,a.is_correct,a.hint_count,"
        + "(select count(*) from aitutor.hint_usages h where h.attempt_id=a.id and h.source='AI') ai_uses,"
        + "row_number() over(partition by a.id order by es.skill_id)=1 first_skill "
        + "from aitutor.attempts a join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
        + "join aitutor.skills sk on sk.id=es.skill_id join aitutor.classrooms scope on scope.grade_id=sk.grade_id "
        + "cross join filters f where scope.id=? and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and (f.activity is null or f.activity='PRACTICE') and (f.skill_code is null or sk.code=f.skill_code) "
        + "and (f.from_at is null or a.submitted_at>=f.from_at) and (f.to_before is null or a.submitted_at<f.to_before)"
        + ") a group by a.student_id) "
        + "select u.id student_id,u.username,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,coalesce(m.mastered,0) mastered,"
        + "coalesce(m.developing,0) developing,coalesce(m.assessed,0) assessed,"
        + "coalesce(w.assigned,0) assigned,coalesce(w.completed,0) completed,x.accuracy,"
        + "coalesce(p.practice_attempts,0) practice_attempts,coalesce(p.practice_correct,0) practice_correct,"
        + "coalesce(p.hint_uses,0) hint_uses,coalesce(p.ai_support_uses,0) ai_support_uses "
        + "from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id "
        + "left join mastery_by_student m on m.student_id=u.id left join work_by_student w on w.student_id=u.id "
        + "left join assessment_by_student x on x.student_id=u.id "
        + "left join practice_by_student p on p.student_id=u.id where cs.classroom_id=? order by coalesce(nullif(btrim(u.full_name),''),u.username),u.id",
        skillCode, activity, fromTimestamp, toTimestamp, classroomId, classroomId, classroomId, classroomId, classroomId);
  }

  /** Current Mastery distribution of the class, one row per approved skill of the class grade. */
  public List<Map<String, Object>> skillMastery(long classroomId) {
    return db.queryForList("select sk.code skill_code,sk.name skill_name,count(cs.student_id) total,"
        + "count(*) filter(where m.mastery_level='MASTERED') mastered,"
        + "count(*) filter(where m.mastery_level='NEARLY_MASTERED') nearly,"
        + "count(*) filter(where m.mastery_level='DEVELOPING') developing "
        + "from aitutor.classrooms c join aitutor.skills sk on sk.grade_id=c.grade_id and sk.review_status='APPROVED' "
        + "join aitutor.classroom_students cs on cs.classroom_id=c.id "
        + "left join aitutor.mastery m on m.student_id=cs.student_id and m.skill_id=sk.id "
        + "where c.id=? group by sk.id,sk.code,sk.name order by sk.code", classroomId);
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

  /**
   * Related Skills are provisionally defined as Skills co-listed on one published lesson.
   * This is a transparent implementation assumption because the current schema has no Skill-group entity.
   */
  public List<Map<String, Object>> difficultyGroupStudents(long classroomId) {
    return db.queryForList("with valid_attempt_skills as ("
        + "select a.id attempt_id,a.student_id,a.submitted_at,es.skill_id from aitutor.attempts a "
        + "join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
        + "where a.context='PRACTICE' and a.status='SUBMITTED' and a.submitted_at is not null "
        + "union all select a.id attempt_id,a.student_id,a.submitted_at,x.skill_id from aitutor.attempts a "
        + "join aitutor.assessment_sessions x on x.id=a.assessment_session_id and x.status='COMPLETED' "
        + "where a.context='ASSESSMENT' and a.status='SUBMITTED' and a.submitted_at is not null), "
        + "evidence_by_student as (select l.id lesson_id,l.code lesson_code,l.title lesson_title,"
        + "et.code error_code,et.name error_name,u.id student_id,"
        + "coalesce(nullif(btrim(u.full_name),''),u.username) full_name,"
        + "count(distinct vas.attempt_id) attempt_count,count(distinct ee.id) occurrences,"
        + "max(ee.detected_at) last_observed_at,"
        + "string_agg(distinct sk.code,',' order by sk.code) skill_codes "
        + "from aitutor.classroom_students cs join aitutor.classrooms c on c.id=cs.classroom_id "
        + "join aitutor.users u on u.id=cs.student_id and u.role='STUDENT' "
        + "join valid_attempt_skills vas on vas.student_id=cs.student_id "
        + "join aitutor.error_evidences ee on ee.attempt_id=vas.attempt_id "
        + "join aitutor.error_types et on et.id=ee.error_type_id "
        + "join aitutor.error_type_skills ets on ets.error_type_id=et.id and ets.skill_id=vas.skill_id "
        + "join aitutor.skills sk on sk.id=vas.skill_id and sk.grade_id=c.grade_id and sk.review_status='APPROVED' "
        + "join aitutor.lesson_skills ls on ls.skill_id=sk.id "
        + "join aitutor.lessons l on l.id=ls.lesson_id and l.status='PUBLISHED' "
        + "join aitutor.topics t on t.id=l.topic_id and t.grade_id=c.grade_id "
        + "where cs.classroom_id=? group by l.id,l.code,l.title,et.code,et.name,u.id,"
        + "coalesce(nullif(btrim(u.full_name),''),u.username)) "
        + "select * from evidence_by_student order by lesson_code,error_code,full_name,student_id",
        classroomId);
  }

  public List<Map<String, Object>> recommendationSignals(long classroomId) {
    return db.queryForList("select cs.classroom_id,cs.student_id,"
        + "coalesce(nullif(btrim(u.full_name),''),u.username) full_name,s.id skill_id,s.code skill_code,s.name skill_name,"
        + "coalesce(m.mastery_level,'NOT_STARTED') mastery_level,coalesce(ev.evidence_attempt_count,0) evidence_attempt_count,"
        + "ev.last_observed_at,coalesce(ev.error_codes,'') error_codes,coalesce(ev.error_name,'') error_name,"
        + "latest_assessment.id latest_assessment_id,latest_assessment.correct_count assessment_correct,"
        + "latest_assessment.total_count assessment_total,latest_assessment.completed_at assessment_completed_at,"
        + "ex.id exercise_id,ex.title exercise_title "
        + "from aitutor.classroom_students cs join aitutor.classrooms c on c.id=cs.classroom_id "
        + "join aitutor.users u on u.id=cs.student_id join aitutor.skills s on s.review_status='APPROVED' "
        + "and s.grade_id=c.grade_id left join aitutor.mastery m on m.student_id=u.id and m.skill_id=s.id "
        + "left join lateral (select x.id,x.correct_count,x.total_count,x.completed_at "
        + "from aitutor.assessment_sessions x where x.student_id=cs.student_id and x.skill_id=s.id "
        + "and x.status='COMPLETED' and x.correct_count is not null "
        + "order by x.completed_at desc,x.id desc limit 1) latest_assessment on true "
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
        + "left join lateral (select v.question_data->>'type' question_type from aitutor.exercise_versions v "
        + "where v.exercise_id=e.id order by v.version_number desc limit 1) version on true "
        + "left join lateral (select a.id,a.is_correct from aitutor.attempts a where a.student_id=cs.student_id "
        + "and a.exercise_id=e.id and a.status='SUBMITTED' order by a.submitted_at desc nulls last,a.id desc limit 1) last_attempt on true "
        + "where es.skill_id=s.id and e.status='APPROVED' and exists(select 1 from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where le.exercise_id=e.id and l.status='PUBLISHED') "
        + "order by case when ev.error_codes is null and (last_attempt.id is null or last_attempt.is_correct=false) then 0 "
        + "when version.question_type=case ev.error_codes "
        + "when 'OBJECT_SELECTION_INCOMPLETE' then 'TAP_TO_COUNT' "
        + "when 'QUANTITY_CHOICE_MISMATCH' then 'TAP_TO_COUNT' "
        + "when 'TARGET_COUNT_MISMATCH' then 'DRAG_DROP' end "
        + "and (last_attempt.id is null or last_attempt.is_correct=false) then 0 else 1 end,e.id limit 1) ex on true where cs.classroom_id=? "
        + "order by coalesce(nullif(btrim(u.full_name),''),u.username),s.code", classroomId);
  }

  public List<Map<String, Object>> relatedSkillRecommendationSignals(long classroomId) {
    return db.queryForList("""
        with attempt_skills as (
          select a.id attempt_id,a.student_id,a.exercise_id,a.submitted_at,es.skill_id
          from aitutor.attempts a
          join aitutor.exercise_skills es on es.exercise_id=a.exercise_id
          where a.context='PRACTICE' and a.status='SUBMITTED'
          union all
          select a.id attempt_id,a.student_id,a.exercise_id,a.submitted_at,x.skill_id
          from aitutor.attempts a
          join aitutor.assessment_sessions x on x.id=a.assessment_session_id and x.status='COMPLETED'
          where a.context='ASSESSMENT' and a.status='SUBMITTED'
        ), evidence as (
          select cs.classroom_id,cs.student_id,l.id lesson_id,et.id error_type_id,et.code error_code,
            et.name error_name,ast.skill_id,observed_skill.code skill_code,ast.attempt_id,
            ast.submitted_at,ee.detected_at observed_at
          from aitutor.classroom_students cs
          join aitutor.classrooms c on c.id=cs.classroom_id
          join aitutor.users u on u.id=cs.student_id and u.role='STUDENT'
          join aitutor.lessons l on l.status='PUBLISHED'
          join aitutor.topics topic on topic.id=l.topic_id and topic.grade_id=c.grade_id
          join aitutor.lesson_skills group_skill on group_skill.lesson_id=l.id
          join aitutor.skills observed_skill on observed_skill.id=group_skill.skill_id
            and observed_skill.grade_id=c.grade_id and observed_skill.review_status='APPROVED'
          join attempt_skills ast on ast.student_id=cs.student_id and ast.skill_id=observed_skill.id
          join aitutor.error_evidences ee on ee.attempt_id=ast.attempt_id
          join aitutor.error_types et on et.id=ee.error_type_id
          join aitutor.error_type_skills ets on ets.error_type_id=et.id and ets.skill_id=ast.skill_id
          where cs.classroom_id=?
        ), patterns as (
          select classroom_id,student_id,lesson_id,error_type_id,error_code,error_name,
            count(distinct attempt_id) evidence_attempt_count,count(distinct skill_id) evidence_skill_count,
            max(observed_at) last_observed_at,
            string_agg(distinct skill_code, ', ' order by skill_code) related_skill_codes
          from evidence
          group by classroom_id,student_id,lesson_id,error_type_id,error_code,error_name
        ), qualified as (
          select p.*,target.skill_id target_skill_id
          from patterns p
          join lateral (
            select e.skill_id from evidence e
            where e.classroom_id=p.classroom_id and e.student_id=p.student_id and e.lesson_id=p.lesson_id
              and e.error_type_id=p.error_type_id
            order by e.observed_at desc,e.submitted_at desc,e.attempt_id desc,e.skill_id
            limit 1
          ) target on true
          where p.evidence_attempt_count>=2 and p.evidence_skill_count>=2
            and not exists (
              select 1 from evidence e
              where e.classroom_id=p.classroom_id and e.student_id=p.student_id and e.lesson_id=p.lesson_id
                and e.error_type_id=p.error_type_id
              group by e.skill_id
              having count(distinct e.attempt_id)>=2
            )
        )
        select q.classroom_id,q.student_id,
          coalesce(nullif(btrim(u.full_name),''),u.username) full_name,
          target_skill.id skill_id,target_skill.code skill_code,target_skill.name skill_name,
          coalesce(m.mastery_level,'NOT_STARTED') mastery_level,q.evidence_attempt_count,
          q.last_observed_at,q.error_code error_codes,q.error_name,q.related_skill_codes,
          ex.id exercise_id,ex.title exercise_title
        from qualified q
        join aitutor.classrooms c on c.id=q.classroom_id
        join aitutor.users u on u.id=q.student_id
        join aitutor.skills target_skill on target_skill.id=q.target_skill_id
        left join aitutor.mastery m on m.student_id=q.student_id and m.skill_id=target_skill.id
        left join lateral (
          select e.id,e.title from aitutor.exercises e
          join aitutor.exercise_skills es on es.exercise_id=e.id and es.skill_id=target_skill.id
          left join lateral (
            select v.question_data->>'type' question_type from aitutor.exercise_versions v
            where v.exercise_id=e.id order by v.version_number desc limit 1
          ) version on true
          left join lateral (
            select a.id,a.is_correct from aitutor.attempts a
            where a.student_id=q.student_id and a.exercise_id=e.id and a.status='SUBMITTED'
            order by a.submitted_at desc nulls last,a.id desc limit 1
          ) last_attempt on true
          where e.status='APPROVED' and exists (
            select 1 from aitutor.lesson_exercises le join aitutor.lessons published_lesson
              on published_lesson.id=le.lesson_id and published_lesson.status='PUBLISHED'
            where le.exercise_id=e.id
          )
          order by case when version.question_type=case q.error_code
              when 'OBJECT_SELECTION_INCOMPLETE' then 'TAP_TO_COUNT'
              when 'QUANTITY_CHOICE_MISMATCH' then 'TAP_TO_COUNT'
              when 'TARGET_COUNT_MISMATCH' then 'DRAG_DROP' end
              and (last_attempt.id is null or last_attempt.is_correct=false) then 0 else 1 end,
            e.id limit 1
        ) ex on true
        order by coalesce(nullif(btrim(u.full_name),''),u.username),target_skill.code,q.last_observed_at desc
        """, classroomId);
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
        + "where r.teacher_id=? and r.classroom_id=? "
        // A pending suggestion for a student who has left the class cannot be turned into work any
        // more; reviewed ones stay as history.
        + "and (r.status<>'PENDING' or exists(select 1 from aitutor.classroom_students cs "
        + "where cs.classroom_id=r.classroom_id and cs.student_id=r.student_id)) "
        + "order by case r.status when 'PENDING' then 0 else 1 end,r.created_at desc,r.id desc",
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
