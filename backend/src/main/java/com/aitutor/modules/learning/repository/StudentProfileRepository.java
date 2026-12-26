package com.aitutor.modules.learning.repository;

import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Read-only, student-scoped queries; assessment answer keys never enter this repository. */
@Repository
@Profile("database")
public class StudentProfileRepository {
  private final JdbcTemplate db;

  public StudentProfileRepository(JdbcTemplate db) {
    this.db = db;
  }

  public List<Map<String, Object>> account(long student) {
    return db.queryForList(
        """
        select u.username,
               u.full_name,
               g.name as grade_name,
               (select string_agg(c.name, ', ' order by c.name)
                  from aitutor.classroom_students cs
                  join aitutor.classrooms c on c.id = cs.classroom_id
                 where cs.student_id = u.id) as classroom
          from aitutor.users u
          left join aitutor.grades g on g.id = u.grade_id
         where u.id = ?
           and u.role = 'STUDENT'
           and u.status = 'ACTIVE'
        """,
        student);
  }

  public List<Map<String, Object>> accountClassrooms(long student) {
    return db.queryForList(
        """
        select c.name as classroom_name,
               coalesce(nullif(trim(t.full_name), ''), t.username) as teacher_name
          from aitutor.classroom_students cs
          join aitutor.classrooms c on c.id = cs.classroom_id
          left join aitutor.users t on t.id = c.teacher_id
         where cs.student_id = ?
         order by c.name, c.id
        """,
        student);
  }

  public List<Map<String, Object>> history(
      long student,
      String type,
      Integer gradeNumber,
      String subjectCode,
      String topicCode,
      String skillCode,
      int limit,
      int offset) {
    int gradeFilter = gradeNumber == null ? 0 : gradeNumber;
    String subjectFilter = subjectCode == null ? "" : subjectCode;
    String topicFilter = topicCode == null ? "" : topicCode;
    String skillFilter = skillCode == null ? "" : skillCode;
    return db.queryForList(
        """
        with practice_ranked as (
          select a.id,
                 a.exercise_id,
                 a.lesson_id,
                 a.submitted_at,
                 a.is_correct,
                 row_number() over (
                   partition by a.exercise_id, coalesce(a.lesson_id, 0)
                   order by a.submitted_at desc, a.id desc
                 ) as rn,
                 count(*) over (
                   partition by a.exercise_id, coalesce(a.lesson_id, 0)
                 ) as attempt_count,
                 sum(case when a.is_correct is true then 1 else 0 end) over (
                   partition by a.exercise_id, coalesce(a.lesson_id, 0)
                 ) as correct_attempt_count
            from aitutor.attempts a
           where a.student_id = ?
             and a.context = 'PRACTICE'
             and a.status in ('SUBMITTED', 'GRADED')
             and a.submitted_at is not null
        )
        select *
          from (
            select 'PRACTICE' as kind,
                   a.id,
                   g.grade_number,
                   g.name as grade_name,
                   sub.code as subject_code,
                   sub.name as subject_name,
                   t.code as topic_code,
                   t.name as topic_name,
                   l.code as lesson_code,
                   l.title as lesson_title,
                   e.title as title,
                   a.submitted_at as completed_at,
                   a.is_correct,
                   null::int as correct_count,
                   null::int as total_count,
                   a.attempt_count::int as attempt_count,
                   a.correct_attempt_count::int as correct_attempt_count,
                   (select sk.code
                      from aitutor.lesson_skills ls
                      join aitutor.skills sk on sk.id = ls.skill_id
                     where ls.lesson_id = a.lesson_id
                       and ls.role = 'PRIMARY'
                     order by sk.code
                     limit 1) as skill_code
              from practice_ranked a
              join aitutor.exercises e on e.id = a.exercise_id
              left join aitutor.lessons l on l.id = a.lesson_id
              left join aitutor.topics t on t.id = l.topic_id
              left join aitutor.grades g on g.id = t.grade_id
              left join aitutor.subjects sub on sub.id = t.subject_id
             where a.rn = 1
            union all
            select 'ASSESSMENT',
                   s.id,
                   g.grade_number,
                   g.name,
                   sub.code,
                   sub.name,
                   t.code,
                   t.name,
                   l.code,
                   l.title,
                   ass.title,
                   s.completed_at,
                   null::boolean,
                   case when snap.session_id is not null
                        then snap.correct_count
                        else s.correct_count end,
                   case when snap.session_id is not null
                        then snap.valid_count
                        else s.total_count end,
                   null::int,
                   null::int,
                   sk.code
              from aitutor.assessment_sessions s
              join aitutor.lessons l on l.id = s.lesson_id
              join aitutor.topics t on t.id = l.topic_id
              join aitutor.grades g on g.id = t.grade_id
              join aitutor.subjects sub on sub.id = t.subject_id
              join aitutor.assessments ass on ass.id = s.assessment_id
              join aitutor.skills sk on sk.id = s.skill_id
              left join aitutor.assessment_result_snapshots snap
                     on snap.session_id = s.id
                    and snap.student_id = s.student_id
                    and snap.skill_id = s.skill_id
             where s.student_id = ?
               and s.status = 'COMPLETED'
               and s.completed_at is not null
          ) h
         where (? = 'ALL' or h.kind = ?)
           and (? = 0 or h.grade_number = ?)
           and (? = '' or h.subject_code = ?)
           and (? = '' or h.topic_code = ?)
           and (? = '' or h.skill_code = ?)
         order by h.completed_at desc, h.id desc
         limit ? offset ?
        """,
        student,
        student,
        type,
        type,
        gradeFilter,
        gradeFilter,
        subjectFilter,
        subjectFilter,
        topicFilter,
        topicFilter,
        skillFilter,
        skillFilter,
        limit,
        offset);
  }

  public List<Map<String, Object>> practice(long student, long id) {
    return db.queryForList(
        """
        select a.id,
               a.exercise_id,
               a.lesson_id,
               g.name as grade_name,
               sub.name as subject_name,
               t.name as topic_name,
               l.title as lesson_title,
               e.title,
               a.answer_data::text as answer,
               a.is_correct,
               a.hint_count,
               a.submitted_at,
               v.question_data->>'instruction' as instruction,
               v.question_data::text as question
          from aitutor.attempts a
          join aitutor.exercises e on e.id = a.exercise_id
          join aitutor.exercise_versions v
            on v.id = a.exercise_version_id
           and v.exercise_id = a.exercise_id
          left join aitutor.lessons l on l.id = a.lesson_id
          left join aitutor.topics t on t.id = l.topic_id
          left join aitutor.grades g on g.id = t.grade_id
          left join aitutor.subjects sub on sub.id = t.subject_id
         where a.id = ?
           and a.student_id = ?
           and a.context = 'PRACTICE'
           and a.status in ('SUBMITTED', 'GRADED')
           and a.submitted_at is not null
        """,
        id,
        student);
  }

  public List<Map<String, Object>> practiceAttemptsForExercise(
      long student, long exerciseId, Long lessonId, int limit) {
    long lessonFilter = lessonId == null ? 0L : lessonId;
    return db.queryForList(
        """
        select a.id,
               a.attempt_number,
               a.answer_data::text as answer,
               a.is_correct,
               a.hint_count,
               a.submitted_at,
               v.question_data::text as question,
               count(*) over () as total_attempts,
               sum(case when a.is_correct is true then 1 else 0 end) over () as correct_attempts
          from aitutor.attempts a
          join aitutor.exercise_versions v
            on v.id = a.exercise_version_id
           and v.exercise_id = a.exercise_id
         where a.student_id = ?
           and a.exercise_id = ?
           and coalesce(a.lesson_id, 0) = ?
           and a.context = 'PRACTICE'
           and a.status in ('SUBMITTED', 'GRADED')
           and a.submitted_at is not null
         order by a.submitted_at desc, a.id desc
         limit ?
        """,
        student,
        exerciseId,
        lessonFilter,
        limit);
  }

  /** Answers a student gave in one completed test session, in the order they were answered. */
  public List<Map<String, Object>> assessmentQuestions(long student, long sessionId) {
    return db.queryForList(
        """
        select a.id,
               e.title,
               a.answer_data::text as answer,
               a.is_correct,
               v.question_data::text as question
          from aitutor.attempts a
          join aitutor.exercises e on e.id = a.exercise_id
          join aitutor.exercise_versions v
            on v.id = a.exercise_version_id
           and v.exercise_id = a.exercise_id
         where a.assessment_session_id = ?
           and a.student_id = ?
           and a.context = 'ASSESSMENT'
           and a.status in ('SUBMITTED', 'GRADED')
           and a.submitted_at is not null
         order by a.id
        """,
        sessionId,
        student);
  }

  public List<Map<String, Object>> assessment(long student, long id) {
    return db.queryForList(
        """
        select s.id,
               g.name as grade_name,
               sub.name as subject_name,
               t.name as topic_name,
               a.title,
               l.title as lesson_title,
               k.name as skill_name,
               s.completed_at,
               s.correct_count,
               s.total_count,
               snap.mastery_level,
               snap.valid_count,
               snap.correct_count as snapshot_correct,
               snap.session_id as snapshot_id
          from aitutor.assessment_sessions s
          join aitutor.assessments a on a.id = s.assessment_id
          join aitutor.lessons l on l.id = s.lesson_id
          join aitutor.topics t on t.id = l.topic_id
          join aitutor.grades g on g.id = t.grade_id
          join aitutor.subjects sub on sub.id = t.subject_id
          join aitutor.skills k on k.id = s.skill_id
          left join aitutor.assessment_result_snapshots snap
                 on snap.session_id = s.id
                and snap.student_id = s.student_id
                and snap.skill_id = s.skill_id
         where s.id = ?
           and s.student_id = ?
           and s.status = 'COMPLETED'
        """,
        id,
        student);
  }

  public List<Map<String, Object>> skills(long student) {
    return db.queryForList(
        """
        select g.grade_number,
               g.name as grade_name,
               sub.code as subject_code,
               sub.name as subject_name,
               t.code as topic_code,
               t.name as topic_name,
               l.code as lesson_code,
               l.title as lesson_title,
               s.code as skill_code,
               s.name as skill_name,
               m.mastery_level,
               m.last_assessed_at,
               recent.correct_count as latest_correct,
               recent.total_count as latest_total,
               recent.completed_at as latest_completed_at,
               recent.snapshot_id,
               (select count(*)
                  from aitutor.attempts a
                 where a.student_id = ?
                   and a.lesson_id = l.id
                   and a.context = 'PRACTICE'
                   and a.status in ('SUBMITTED', 'GRADED')) as practice_count,
               exists(select 1
                        from aitutor.assessment_sessions ses
                       where ses.student_id = ?
                         and ses.skill_id = s.id
                         and ses.status = 'IN_PROGRESS') as in_progress,
               exists(select 1
                        from aitutor.assessment_result_snapshots x
                       where x.student_id = ?
                         and x.skill_id = s.id) as has_snapshot_history
          from aitutor.topics t
          join aitutor.grades g on g.id = t.grade_id
          join aitutor.subjects sub on sub.id = t.subject_id
          join aitutor.lessons l on l.topic_id = t.id
          join aitutor.lesson_skills ls
            on ls.lesson_id = l.id
           and ls.role = 'PRIMARY'
          join aitutor.skills s on s.id = ls.skill_id
          left join aitutor.mastery m
                 on m.skill_id = s.id
                and m.student_id = ?
          left join lateral (
            select case when snap.session_id is not null
                        then snap.correct_count
                        else ses.correct_count end as correct_count,
                   case when snap.session_id is not null
                        then snap.valid_count
                        else ses.total_count end as total_count,
                   ses.completed_at,
                   snap.session_id as snapshot_id
              from aitutor.assessment_sessions ses
              left join aitutor.assessment_result_snapshots snap
                     on snap.session_id = ses.id
                    and snap.student_id = ses.student_id
                    and snap.skill_id = ses.skill_id
             where ses.student_id = ?
               and ses.skill_id = s.id
               and ses.status = 'COMPLETED'
             order by ses.completed_at desc, ses.id desc
             limit 1
          ) recent on true
         where t.status = 'PUBLISHED'
           and l.status = 'PUBLISHED'
           and (s.code ~ '^NUM-(0[1-9]|1[0-6])$' or s.code ~ '^OPS-0[1-9]$')
         order by g.grade_number, sub.code, t.order_index, l.order_index, s.code
        """,
        student,
        student,
        student,
        student,
        student);
  }

  public List<Map<String, Object>> skillHistory(
      long student, String code, int limit, int offset) {
    return db.queryForList(
        """
        select ses.completed_at,
               ses.correct_count,
               ses.total_count,
               snap.mastery_level,
               snap.valid_count,
               snap.correct_count as snapshot_correct,
               snap.session_id as snapshot_id
          from aitutor.assessment_sessions ses
          join aitutor.skills sk on sk.id = ses.skill_id
          left join aitutor.assessment_result_snapshots snap
                 on snap.session_id = ses.id
                and snap.student_id = ses.student_id
                and snap.skill_id = ses.skill_id
         where ses.student_id = ?
           and sk.code = ?
           and ses.status = 'COMPLETED'
         order by ses.completed_at desc, ses.id desc
         limit ? offset ?
        """,
        student,
        code,
        limit,
        offset);
  }
}
