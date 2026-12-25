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

  public boolean studentInClass(long classroomId, long studentId) {
    return !db.queryForList("select 1 from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id "
        + "where cs.classroom_id=? and cs.student_id=? and u.role='STUDENT'", classroomId, studentId).isEmpty();
  }

  /**
   * Latest valid answer of every student of the class to every question (exercise), per skill. Practice
   * counts for the skill of the exercise, a completed assessment for the skill of its session. Only the
   * most recent answer matters: a question is a current mistake while that answer is wrong, and the
   * next correct answer clears it. The class id is the first bind parameter.
   */
  private static final String LATEST_ANSWERS = """
      with roster as (
        select cs.student_id,c.grade_id from aitutor.classroom_students cs
        join aitutor.classrooms c on c.id=cs.classroom_id where cs.classroom_id=?
      ), valid_answers as (
        select a.student_id,es.skill_id,a.exercise_id,a.id attempt_id,a.is_correct,a.context,
          a.attempt_number,a.submitted_at
        from aitutor.attempts a join roster r on r.student_id=a.student_id
        join aitutor.exercise_skills es on es.exercise_id=a.exercise_id
        where a.context='PRACTICE' and a.status='SUBMITTED' and a.submitted_at is not null
        union all
        select a.student_id,x.skill_id,a.exercise_id,a.id,a.is_correct,a.context,a.attempt_number,a.submitted_at
        from aitutor.attempts a join roster r on r.student_id=a.student_id
        join aitutor.assessment_sessions x on x.id=a.assessment_session_id and x.status='COMPLETED'
        where a.context='ASSESSMENT' and a.status='SUBMITTED' and a.submitted_at is not null
      ), latest_answers as (
        select distinct on (v.student_id,v.skill_id,v.exercise_id) v.*
        from valid_answers v
        order by v.student_id,v.skill_id,v.exercise_id,v.submitted_at desc,v.attempt_id desc
      )
      """;

  /** Questions each student of the class currently has wrong, newest first (one row per student and question). */
  public List<Map<String, Object>> currentErrors(long classroomId) {
    return db.queryForList(LATEST_ANSWERS
        + "select u.id student_id,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,"
        + "l.id lesson_id,l.code lesson_code,l.title lesson_title,sk.code skill_code,sk.name skill_name,"
        + "e.id exercise_id,e.code exercise_code,e.title exercise_title,la.attempt_id,la.context,"
        + "la.attempt_number,la.submitted_at observed_at "
        + "from latest_answers la join roster r on r.student_id=la.student_id "
        + "join aitutor.users u on u.id=la.student_id and u.role='STUDENT' "
        + "join aitutor.skills sk on sk.id=la.skill_id and sk.grade_id=r.grade_id and sk.review_status='APPROVED' "
        + "join aitutor.lesson_skills ls on ls.skill_id=sk.id "
        + "join aitutor.lessons l on l.id=ls.lesson_id and l.status='PUBLISHED' "
        + "join aitutor.topics t on t.id=l.topic_id and t.grade_id=r.grade_id "
        + "join aitutor.exercises e on e.id=la.exercise_id "
        + "where la.is_correct=false order by la.submitted_at desc,la.attempt_id desc", classroomId);
  }

  /**
   * One signal per student and skill that still has a wrong question: how many, the latest one, and the
   * exercise to suggest (the latest wrong question itself when it can be assigned, otherwise another
   * approved exercise of the skill the student has not answered correctly yet).
   */
  public List<Map<String, Object>> recommendationSignals(long classroomId) {
    return db.queryForList(LATEST_ANSWERS + """
        , wrong as (
          select la.student_id,la.skill_id,count(*) wrong_count,max(la.submitted_at) last_wrong_at,
            (array_agg(la.attempt_id order by la.submitted_at desc,la.attempt_id desc))[1] latest_attempt_id,
            (array_agg(la.exercise_id order by la.submitted_at desc,la.attempt_id desc))[1] latest_exercise_id,
            (array_agg(la.context order by la.submitted_at desc,la.attempt_id desc))[1] latest_context
          from latest_answers la join roster r on r.student_id=la.student_id
          join aitutor.skills sk on sk.id=la.skill_id and sk.grade_id=r.grade_id and sk.review_status='APPROVED'
          where la.is_correct=false group by la.student_id,la.skill_id
        )
        select w.student_id,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,s.id skill_id,
          s.code skill_code,s.name skill_name,coalesce(m.mastery_level,'NOT_STARTED') mastery_level,
          w.wrong_count,w.last_wrong_at,w.latest_attempt_id,w.latest_context,
          latest.title latest_exercise_title,ex.id exercise_id,ex.title exercise_title
        from wrong w
        join aitutor.users u on u.id=w.student_id and u.role='STUDENT'
        join aitutor.skills s on s.id=w.skill_id
        join aitutor.exercises latest on latest.id=w.latest_exercise_id
        left join aitutor.mastery m on m.student_id=w.student_id and m.skill_id=w.skill_id
        left join lateral (
          select e.id,e.title from aitutor.exercises e
          join aitutor.exercise_skills es on es.exercise_id=e.id and es.skill_id=w.skill_id
          left join lateral (
            select a.id,a.is_correct from aitutor.attempts a
            where a.student_id=w.student_id and a.exercise_id=e.id and a.status='SUBMITTED'
            order by a.submitted_at desc nulls last,a.id desc limit 1
          ) last_attempt on true
          where e.status='APPROVED' and exists (
            select 1 from aitutor.lesson_exercises le join aitutor.lessons published_lesson
              on published_lesson.id=le.lesson_id and published_lesson.status='PUBLISHED'
            where le.exercise_id=e.id)
          order by case when e.id=w.latest_exercise_id then 0
              when last_attempt.id is null or last_attempt.is_correct=false then 1 else 2 end,e.id
          limit 1
        ) ex on true
        order by coalesce(nullif(btrim(u.full_name),''),u.username),s.code
        """, classroomId);
  }

  public List<Map<String, Object>> exerciseChoices(long skillId) {
    return db.queryForList("select distinct e.id,e.title from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id where es.skill_id=? and e.status='APPROVED' "
        + "and exists(select 1 from aitutor.lesson_exercises le join aitutor.lessons l on l.id=le.lesson_id "
        + "where le.exercise_id=e.id and l.status='PUBLISHED') order by e.title,e.id", skillId);
  }

  /** A new suggestion, or the refreshed figures of the pending one with the same key; reviewed ones are never touched. */
  public void upsertRecommendation(String key, long teacherId, long classroomId, long studentId,
      long skillId, long exerciseId, String reason, int wrongQuestionCount, String masteryLevel,
      java.time.Instant observedAt) {
    db.update("insert into aitutor.recommendations(student_id,skill_id,reason,recommendation_type,exercise_id,"
        + "priority,status,teacher_id,classroom_id,recommendation_key,source_evidence_count,source_mastery_level,evidence_observed_at) "
        + "values(?,?,?,'REVIEW',?,2,'PENDING',?,?,?,?,?,?) "
        + "on conflict (recommendation_key) do update set reason=excluded.reason,exercise_id=excluded.exercise_id,"
        + "source_evidence_count=excluded.source_evidence_count,source_mastery_level=excluded.source_mastery_level,"
        + "evidence_observed_at=excluded.evidence_observed_at where aitutor.recommendations.status='PENDING'",
        studentId, skillId, reason, exerciseId, teacherId, classroomId, key, wrongQuestionCount,
        masteryLevel, Timestamp.from(observedAt));
  }

  /**
   * Pending suggestions whose basis no longer holds (the question was answered correctly, or a newer
   * wrong answer replaced it). Reviewed suggestions are history and stay.
   */
  public int deleteStalePending(long teacherId, long classroomId, java.util.Collection<String> currentKeys) {
    if (currentKeys.isEmpty())
      return db.update("delete from aitutor.recommendations where teacher_id=? and classroom_id=? and status='PENDING'",
          teacherId, classroomId);
    var args = new java.util.ArrayList<Object>(List.of(teacherId, classroomId));
    args.addAll(currentKeys);
    String marks = String.join(",", java.util.Collections.nCopies(currentKeys.size(), "?"));
    return db.update("delete from aitutor.recommendations where teacher_id=? and classroom_id=? and status='PENDING' "
        + "and recommendation_key not in (" + marks + ")", args.toArray());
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
