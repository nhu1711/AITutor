package com.aitutor.modules.parent.repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class ParentRepository {
  private final JdbcTemplate db;

  public ParentRepository(JdbcTemplate db) { this.db = db; }

  public boolean activeStudent(long id) {
    return !db.queryForList("select 1 from aitutor.users where id=? and role='STUDENT' "
        + "and status='ACTIVE' and email_verified_at is not null", id).isEmpty();
  }

  public boolean activeParent(long id) {
    return !db.queryForList("select 1 from aitutor.users where id=? and role='PARENT' "
        + "and status='ACTIVE' and email_verified_at is not null", id).isEmpty();
  }

  public Instant createLinkCode(long studentId, String hash, Instant expiresAt) {
    db.update("insert into aitutor.parent_link_codes(student_id,code_hash,expires_at) values(?,?,?)",
        studentId, hash, timestamp(expiresAt));
    return expiresAt;
  }

  public Map<String, Object> redeemLinkCode(long parentId, String hash) {
    var rows = db.queryForList("update aitutor.parent_link_codes c set redeemed_at=now(),redeemed_by_parent_id=? "
        + "from aitutor.users u where c.student_id=u.id and u.role='STUDENT' and u.status='ACTIVE' "
        + "and u.email_verified_at is not null and c.code_hash=? and c.redeemed_at is null "
        + "and c.expires_at>now() returning c.student_id",
        parentId, hash);
    if (rows.isEmpty()) return null;
    long studentId = ((Number) rows.get(0).get("student_id")).longValue();
    db.update("insert into aitutor.parent_student_links(parent_id,student_id) values(?,?) "
        + "on conflict(parent_id,student_id) do nothing", parentId, studentId);
    return db.queryForMap("select u.id student_id,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,"
        + "coalesce(g.name,'Chưa gán khối') grade_name,psl.linked_at "
        + "from aitutor.parent_student_links psl join aitutor.users u on u.id=psl.student_id "
        + "left join aitutor.grades g on g.id=u.grade_id where psl.parent_id=? and psl.student_id=?",
        parentId, studentId);
  }

  public boolean linked(long parentId, long studentId) {
    return !db.queryForList("select 1 from aitutor.parent_student_links where parent_id=? and student_id=?",
        parentId, studentId).isEmpty();
  }

  public List<Map<String, Object>> children(long parentId) {
    return db.queryForList("select u.id student_id,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,"
        + "coalesce(g.name,'Chưa gán khối') grade_name,l.linked_at "
        + "from aitutor.parent_student_links l join aitutor.users u on u.id=l.student_id "
        + "left join aitutor.grades g on g.id=u.grade_id where l.parent_id=? and u.role='STUDENT' "
        + "and u.status='ACTIVE' and u.email_verified_at is not null order by coalesce(nullif(btrim(u.full_name),''),u.username),u.id", parentId);
  }

  public boolean unlink(long parentId, long studentId) {
    return db.update("delete from aitutor.parent_student_links where parent_id=? and student_id=?",
        parentId, studentId) == 1;
  }

  public Map<String, Object> child(long studentId) {
    var rows = db.queryForList("select u.id,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,"
        + "coalesce(g.name,'Chưa gán khối') grade_name from aitutor.users u "
        + "left join aitutor.grades g on g.id=u.grade_id where u.id=? and u.role='STUDENT' "
        + "and u.status='ACTIVE' and u.email_verified_at is not null",
        studentId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<Map<String, Object>> skills(long studentId, Instant from, Instant to) {
    Timestamp fromTimestamp = timestamp(from);
    Timestamp toTimestamp = timestamp(to);
    return db.queryForList("select s.code skill_code,s.name skill_name,coalesce(m.mastery_level,'NOT_STARTED') mastery_level,"
        + "coalesce(m.mastery_score,0) mastery_score,"
        + "(select count(*) from aitutor.attempts a join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
        + "where a.student_id=u.id and es.skill_id=s.id and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and a.submitted_at>=? and a.submitted_at<?) practice_attempts,"
        + "(select count(*) from aitutor.attempts a join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
        + "where a.student_id=u.id and es.skill_id=s.id and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and a.is_correct and a.submitted_at>=? and a.submitted_at<?) practice_correct,"
        + "(select coalesce(sum(a.hint_count),0) from aitutor.attempts a join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
        + "where a.student_id=u.id and es.skill_id=s.id and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and a.submitted_at>=? and a.submitted_at<?) hint_uses,"
        + "(select count(*) from aitutor.hint_usages h join aitutor.attempts a on a.id=h.attempt_id "
        + "where h.source='AI' and a.student_id=u.id and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and exists(select 1 from aitutor.exercise_skills es where es.exercise_id=a.exercise_id and es.skill_id=s.id) "
        + "and a.submitted_at>=? and a.submitted_at<?) ai_support_uses,"
        + "(select count(*) from aitutor.assessment_sessions x where x.student_id=u.id and x.skill_id=s.id "
        + "and x.status='COMPLETED' and x.completed_at>=? and x.completed_at<?) completed_assessments,"
        + "(select x.correct_count from aitutor.assessment_sessions x where x.student_id=u.id and x.skill_id=s.id "
        + "and x.status='COMPLETED' and x.completed_at>=? and x.completed_at<? order by x.completed_at desc limit 1) latest_correct,"
        + "(select x.total_count from aitutor.assessment_sessions x where x.student_id=u.id and x.skill_id=s.id "
        + "and x.status='COMPLETED' and x.completed_at>=? and x.completed_at<? order by x.completed_at desc limit 1) latest_total,"
        + "(select x.completed_at from aitutor.assessment_sessions x where x.student_id=u.id and x.skill_id=s.id "
        + "and x.status='COMPLETED' and x.completed_at>=? and x.completed_at<? order by x.completed_at desc limit 1) latest_at "
        + "from aitutor.users u join aitutor.skills s on s.review_status='APPROVED' "
        + "and (s.grade_id=u.grade_id or exists (select 1 from aitutor.classroom_students cs "
        + "join aitutor.classrooms c on c.id=cs.classroom_id where cs.student_id=u.id and c.grade_id=s.grade_id)) "
        + "left join aitutor.mastery m on m.student_id=u.id and m.skill_id=s.id where u.id=? order by s.code",
        fromTimestamp, toTimestamp, fromTimestamp, toTimestamp, fromTimestamp, toTimestamp,
        fromTimestamp, toTimestamp, fromTimestamp, toTimestamp, fromTimestamp, toTimestamp,
        fromTimestamp, toTimestamp, fromTimestamp, toTimestamp, studentId);
  }

  /** Published lesson and topic of every skill, the same names the child sees in the Student area. */
  public List<Map<String, Object>> skillLessons() {
    return db.queryForList("select s.code skill_code,l.title lesson_title,l.order_index lesson_order,"
        + "t.name topic_name,t.order_index topic_order,ls.role "
        + "from aitutor.lesson_skills ls join aitutor.skills s on s.id=ls.skill_id "
        + "join aitutor.lessons l on l.id=ls.lesson_id and l.status='PUBLISHED' "
        + "join aitutor.topics t on t.id=l.topic_id "
        + "order by case ls.role when 'PRIMARY' then 0 else 1 end,t.order_index,l.order_index,l.id");
  }

  public List<Map<String, Object>> practiceActivities(long studentId, Instant from, Instant to) {
    return db.queryForList("select a.id activity_id,e.title,coalesce(string_agg(distinct s.code,', ' order by s.code),'') skill_codes,"
        + "a.is_correct,a.hint_count,a.started_at,a.submitted_at,"
        + "(select count(*) from aitutor.hint_usages h where h.attempt_id=a.id and h.source='AI') ai_support_count,"
        + "greatest(0,(extract(epoch from (a.submitted_at-a.started_at))*1000)::bigint) elapsed_ms "
        + "from aitutor.attempts a join aitutor.exercises e on e.id=a.exercise_id "
        + "left join aitutor.exercise_skills es on es.exercise_id=e.id left join aitutor.skills s on s.id=es.skill_id "
        + "where a.student_id=? and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and a.submitted_at>=? and a.submitted_at<? group by a.id,e.title order by a.submitted_at desc,a.id desc",
        studentId, timestamp(from), timestamp(to));
  }

  public Map<String, Object> childSkill(long studentId, String skillCode) {
    var rows = db.queryForList("select s.id skill_id,s.code skill_code,s.name skill_name,"
        + "coalesce(m.mastery_level,'NOT_STARTED') mastery_level,coalesce(m.mastery_score,0) mastery_score "
        + "from aitutor.users u join aitutor.skills s on s.review_status='APPROVED' and s.code=? "
        + "and (s.grade_id=u.grade_id or exists (select 1 from aitutor.classroom_students cs "
        + "join aitutor.classrooms c on c.id=cs.classroom_id where cs.student_id=u.id and c.grade_id=s.grade_id)) "
        + "left join aitutor.mastery m on m.student_id=u.id and m.skill_id=s.id where u.id=?", skillCode, studentId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<Map<String, Object>> skillPracticeActivities(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForList("select a.id activity_id,e.title,s.code skill_codes,a.is_correct,a.hint_count,"
        + "a.started_at,a.submitted_at,"
        + "(select count(*) from aitutor.hint_usages h where h.attempt_id=a.id and h.source='AI') ai_support_count,"
        + "greatest(0,(extract(epoch from (a.submitted_at-a.started_at))*1000)::bigint) elapsed_ms "
        + "from aitutor.attempts a join aitutor.exercises e on e.id=a.exercise_id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id and es.skill_id=? "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "where a.student_id=? and a.context='PRACTICE' and a.status='SUBMITTED' "
        + "and a.submitted_at>=? and a.submitted_at<? order by a.submitted_at desc,a.id desc",
        skillId, studentId, timestamp(from), timestamp(to));
  }

  public List<Map<String, Object>> skillAssessments(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForList("select x.id activity_id,a.title,s.code skill_codes,x.correct_count,x.total_count,"
        + "x.started_at,x.completed_at,"
        + "greatest(0,(extract(epoch from (x.completed_at-x.started_at))*1000)::bigint) elapsed_ms "
        + "from aitutor.assessment_sessions x join aitutor.assessments a on a.id=x.assessment_id "
        + "join aitutor.skills s on s.id=x.skill_id where x.student_id=? and x.skill_id=? and x.status='COMPLETED' "
        + "and x.completed_at>=? and x.completed_at<? order by x.completed_at desc,x.id desc",
        studentId, skillId, timestamp(from), timestamp(to));
  }

  /** Mastery levels recorded at Assessment completion; never inferred from the current level. */
  public List<Map<String, Object>> masterySnapshots(long studentId, long skillId, Instant from, Instant to) {
    return db.queryForList("select r.session_id,r.completed_at,r.mastery_level,r.correct_count,"
        + "r.question_count,r.normalized_score from aitutor.assessment_result_snapshots r "
        + "where r.student_id=? and r.skill_id=? and r.completed_at>=? and r.completed_at<? "
        + "order by r.completed_at,r.session_id", studentId, skillId, timestamp(from), timestamp(to));
  }

  public List<Map<String, Object>> assessments(long studentId, Instant from, Instant to) {
    return db.queryForList("select x.id activity_id,a.title,coalesce(s.code,x.skill_id::text) skill_codes,"
        + "x.correct_count,x.total_count,x.started_at,x.completed_at,"
        + "greatest(0,(extract(epoch from (x.completed_at-x.started_at))*1000)::bigint) elapsed_ms "
        + "from aitutor.assessment_sessions x join aitutor.assessments a on a.id=x.assessment_id "
        + "left join aitutor.skills s on s.id=x.skill_id where x.student_id=? and x.status='COMPLETED' "
        + "and x.completed_at>=? and x.completed_at<? order by x.completed_at desc,x.id desc",
        studentId, timestamp(from), timestamp(to));
  }

  public List<Map<String, Object>> assignments(long studentId, Instant from, Instant to) {
    return db.queryForList("select a.id assignment_id,a.title,a.assignment_type,ast.status,a.assigned_at,a.available_from,a.due_at,"
        + "(select count(*) from aitutor.assignment_items i where i.assignment_id=a.id) content_count,"
        + REVIEW + ",tp.topic_name,tp.topic_order,tp.lesson_title from aitutor.assignment_students ast "
        + "join aitutor.assignments a on a.id=ast.assignment_id "
        + FIRST_LESSON
        + "where ast.student_id=? and a.assigned_at>=? and a.assigned_at<? "
        + "order by a.assigned_at desc,a.id desc",
        studentId, timestamp(from), timestamp(to));
  }

  public List<Map<String, Object>> visibleAssignments(long studentId) {
    return db.queryForList("select a.id assignment_id,a.title,a.assignment_type,ast.status,a.assigned_at,a.available_from,a.due_at,"
        + "(select count(*) from aitutor.assignment_items i where i.assignment_id=a.id) content_count,"
        + REVIEW + ",tp.topic_name,tp.topic_order,tp.lesson_title from aitutor.assignment_students ast "
        + "join aitutor.assignments a on a.id=ast.assignment_id "
        + FIRST_LESSON
        + "where ast.student_id=? and (a.status='PUBLISHED' or ast.status in ('IN_PROGRESS','COMPLETED')) "
        + "order by a.assigned_at desc,a.id desc", studentId);
  }

  public Map<String, Object> assignmentDetail(long studentId, long assignmentId) {
    var rows = db.queryForList("select a.id assignment_id,a.title,a.assignment_type,ast.status,"
        + "a.assigned_at,a.available_from,a.due_at,ast.completed_at,"
        + "(select count(*) from aitutor.attempts at where at.assignment_id=a.id "
        + "and at.student_id=? and at.context='PRACTICE' and at.status='SUBMITTED') practice_attempts,"
        + "(select count(*) from aitutor.attempts at where at.assignment_id=a.id "
        + "and at.student_id=? and at.context='PRACTICE' and at.status='SUBMITTED' "
        + "and at.is_correct) practice_correct,"
        + "(select x.correct_count from aitutor.assessment_sessions x "
        + "where x.assignment_id=a.id and x.student_id=? and x.status='COMPLETED' "
        + "order by x.completed_at desc,x.id desc limit 1) assessment_correct,"
        + "(select x.total_count from aitutor.assessment_sessions x "
        + "where x.assignment_id=a.id and x.student_id=? and x.status='COMPLETED' "
        + "order by x.completed_at desc,x.id desc limit 1) assessment_total,"
        + REVIEW + ",tp.topic_name,tp.lesson_title "
        + "from aitutor.assignment_students ast join aitutor.assignments a on a.id=ast.assignment_id "
        + FIRST_LESSON
        + "where ast.student_id=? and a.id=? "
        + "and (a.status='PUBLISHED' or ast.status in ('IN_PROGRESS','COMPLETED'))",
        studentId, studentId, studentId, studentId, studentId, assignmentId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<String> assignmentContentTitles(long assignmentId) {
    return db.queryForList("select coalesce(e.title,ass.title,m.title) "
        + "from aitutor.assignment_items i "
        + "left join aitutor.exercises e on e.id=i.exercise_id "
        + "left join aitutor.assessments ass on ass.id=i.assessment_id "
        + "left join aitutor.learning_materials m on m.id=i.material_id "
        + "where i.assignment_id=? order by i.order_index,i.id", String.class, assignmentId);
  }

  /** True for practice the teacher made from the Support suggestions ("Ôn tập"). */
  private static final String REVIEW = "exists(select 1 from aitutor.recommendations r where r.assignment_id=a.id) review";

  /** The topic and lesson of an assignment: those of its first exercise (or of the first question of its test). */
  private static final String FIRST_LESSON = "left join lateral (select t.name topic_name,t.order_index topic_order,l.title lesson_title from ("
        + "select coalesce(i.exercise_id,(select ae.exercise_id from aitutor.assessment_exercises ae "
        + "where ae.assessment_id=i.assessment_id order by ae.order_index,ae.exercise_id limit 1)) exercise_id "
        + "from aitutor.assignment_items i where i.assignment_id=a.id order by i.order_index,i.id limit 1) first_item "
        + "join aitutor.exercise_skills es on es.exercise_id=first_item.exercise_id "
        + "join aitutor.lesson_skills ls on ls.skill_id=es.skill_id "
        + "join aitutor.lessons l on l.id=ls.lesson_id and l.status='PUBLISHED' join aitutor.topics t on t.id=l.topic_id "
        + "order by case ls.role when 'PRIMARY' then 0 else 1 end,t.order_index,l.order_index,l.id limit 1) tp on true ";

  private static Timestamp timestamp(Instant instant) {
    return Timestamp.from(instant);
  }
}
