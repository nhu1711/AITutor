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
  public StudentProfileRepository(JdbcTemplate db) { this.db=db; }

  public List<Map<String,Object>> account(long student) {
    return db.queryForList("select u.username,u.full_name,g.name as grade_name, "
        + "(select string_agg(c.name, ', ' order by c.name) from aitutor.classroom_students cs join aitutor.classrooms c on c.id=cs.classroom_id where cs.student_id=u.id) as classroom "
        + "from aitutor.users u left join aitutor.grades g on g.id=u.grade_id where u.id=? and u.role='STUDENT' and u.status='ACTIVE'",student);
  }

  public List<Map<String,Object>> history(long student, String type, int limit, int offset) {
    return db.queryForList("select * from ("
        + "select 'PRACTICE' as kind,a.id,l.title as lesson_title,e.title as title,a.submitted_at as completed_at,a.is_correct,null::int as correct_count,null::int as total_count "
        + "from aitutor.attempts a join aitutor.exercises e on e.id=a.exercise_id left join aitutor.lessons l on l.id=a.lesson_id "
        + "where a.student_id=? and a.context='PRACTICE' and a.status in ('SUBMITTED','GRADED') and a.submitted_at is not null "
        + "union all select 'ASSESSMENT',s.id,l.title,ass.title,s.completed_at,null::boolean,s.correct_count,s.total_count "
        + "from aitutor.assessment_sessions s join aitutor.lessons l on l.id=s.lesson_id join aitutor.assessments ass on ass.id=s.assessment_id "
        + "where s.student_id=? and s.status='COMPLETED' and s.completed_at is not null) h "
        + "where (?='ALL' or h.kind=?) order by h.completed_at desc,h.id desc limit ? offset ?",student,student,type,type,limit,offset);
  }

  public List<Map<String,Object>> practice(long student,long id) {
    return db.queryForList("select a.id,e.title,a.answer_data::text as answer,a.is_correct,a.hint_count,a.submitted_at, "
        + "v.question_data->>'instruction' as instruction,v.question_data::text as question from aitutor.attempts a "
        + "join aitutor.exercises e on e.id=a.exercise_id join aitutor.exercise_versions v on v.id=a.exercise_version_id and v.exercise_id=a.exercise_id "
        + "where a.id=? and a.student_id=? and a.context='PRACTICE' and a.status in ('SUBMITTED','GRADED') and a.submitted_at is not null",id,student);
  }

  public List<Map<String,Object>> assessment(long student,long id) {
    return db.queryForList("select s.id,a.title,l.title as lesson_title,k.name as skill_name,s.completed_at,s.correct_count,s.total_count, "
        + "snap.mastery_level,snap.valid_count,snap.correct_count as snapshot_correct,snap.session_id as snapshot_id "
        + "from aitutor.assessment_sessions s join aitutor.assessments a on a.id=s.assessment_id "
        + "join aitutor.lessons l on l.id=s.lesson_id join aitutor.skills k on k.id=s.skill_id "
        + "left join aitutor.assessment_result_snapshots snap on snap.session_id=s.id and snap.student_id=s.student_id and snap.skill_id=s.skill_id "
        + "where s.id=? and s.student_id=? and s.status='COMPLETED'",id,student);
  }

  public List<Map<String,Object>> skills(long student) {
    return db.queryForList("select t.code as topic_code,t.name as topic_name,l.code as lesson_code,l.title as lesson_title,s.code as skill_code,s.name as skill_name, "
        + "m.mastery_level,m.last_assessed_at,recent.correct_count as latest_correct,recent.total_count as latest_total,recent.completed_at as latest_completed_at,recent.snapshot_id, "
        + "(select count(*) from aitutor.attempts a where a.student_id=? and a.lesson_id=l.id and a.context='PRACTICE' and a.status in ('SUBMITTED','GRADED')) as practice_count, "
        + "exists(select 1 from aitutor.assessment_sessions ses where ses.student_id=? and ses.skill_id=s.id and ses.status='IN_PROGRESS') as in_progress "
        + ",exists(select 1 from aitutor.assessment_result_snapshots x where x.student_id=? and x.skill_id=s.id) as has_snapshot_history "
        + "from aitutor.topics t join aitutor.lessons l on l.topic_id=t.id join aitutor.lesson_skills ls on ls.lesson_id=l.id and ls.role='PRIMARY' "
        + "join aitutor.skills s on s.id=ls.skill_id left join aitutor.mastery m on m.skill_id=s.id and m.student_id=? "
        + "left join lateral (select case when snap.session_id is not null then snap.correct_count else ses.correct_count end as correct_count, "
        + "case when snap.session_id is not null then snap.valid_count else ses.total_count end as total_count,ses.completed_at,snap.session_id as snapshot_id from aitutor.assessment_sessions ses "
        + "left join aitutor.assessment_result_snapshots snap on snap.session_id=ses.id and snap.student_id=ses.student_id and snap.skill_id=ses.skill_id "
        + "where ses.student_id=? and ses.skill_id=s.id and ses.status='COMPLETED' order by ses.completed_at desc,ses.id desc limit 1) recent on true "
        + "where t.status='PUBLISHED' and l.status='PUBLISHED' and (s.code ~ '^NUM-(0[1-9]|1[0-6])$' or s.code ~ '^OPS-0[1-9]$') "
        + "order by t.order_index,l.order_index,s.code",student,student,student,student,student);
  }

  public List<Map<String,Object>> skillHistory(long student,String code,int limit,int offset) {
    return db.queryForList("select ses.completed_at,ses.correct_count,ses.total_count,snap.mastery_level,snap.valid_count,snap.correct_count as snapshot_correct,snap.session_id as snapshot_id "
        + "from aitutor.assessment_sessions ses join aitutor.skills sk on sk.id=ses.skill_id "
        + "left join aitutor.assessment_result_snapshots snap on snap.session_id=ses.id and snap.student_id=ses.student_id and snap.skill_id=ses.skill_id "
        + "where ses.student_id=? and sk.code=? and ses.status='COMPLETED' order by ses.completed_at desc,ses.id desc limit ? offset ?",student,code,limit,offset);
  }
}
