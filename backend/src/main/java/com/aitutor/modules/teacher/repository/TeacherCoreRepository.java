package com.aitutor.modules.teacher.repository;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class TeacherCoreRepository {
  private final JdbcTemplate db;

  public TeacherCoreRepository(JdbcTemplate db) { this.db = db; }

  public boolean gradeExists(long gradeId) {
    return !db.queryForList("select 1 from aitutor.grades where id=?", gradeId).isEmpty();
  }

  public List<Map<String, Object>> grades() {
    return db.queryForList("select id,name from aitutor.grades order by id");
  }

  public List<Map<String, Object>> classrooms(long teacherId) {
    return db.queryForList("select c.id,c.name,c.class_code,c.grade_id,c.school_year,"
        + "count(cs.student_id) student_count from aitutor.classrooms c "
        + "left join aitutor.classroom_students cs on cs.classroom_id=c.id "
        + "where c.teacher_id=? group by c.id order by c.id desc", teacherId);
  }

  public Map<String, Object> classroom(long teacherId, long classroomId, boolean lock) {
    var rows = db.queryForList("select c.id,c.name,c.class_code,c.grade_id,c.school_year,"
        + "(select count(*) from aitutor.classroom_students cs where cs.classroom_id=c.id) student_count "
        + "from aitutor.classrooms c "
        + "where teacher_id=? and id=?" + (lock ? " for update" : ""), teacherId, classroomId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public long createClass(long teacherId, String name, long gradeId, String code, String year) {
    return db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id,school_year) "
        + "values (?,?,?,?,?) returning id", Long.class, name, code, gradeId, teacherId, year);
  }

  public void updateClass(long classroomId, String name, String year) {
    db.update("update aitutor.classrooms set name=?,school_year=? where id=?", name, year, classroomId);
  }

  public List<Map<String, Object>> students(long classroomId) {
    return db.queryForList("select u.id,u.username,u.full_name,u.grade_id "
        + "from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id "
        + "where cs.classroom_id=? order by u.full_name,u.id", classroomId);
  }

  public Map<String, Object> activeStudent(String username) {
    var rows = db.queryForList("select id,username,full_name,grade_id from aitutor.users "
        + "where username=? and role='STUDENT' and status='ACTIVE' "
        + "and email_verified_at is not null", username);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean enrolled(long classroomId, long studentId) {
    return !db.queryForList("select 1 from aitutor.classroom_students where classroom_id=? and student_id=?",
        classroomId, studentId).isEmpty();
  }

  public void enroll(long classroomId, long studentId) {
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values (?,?) "
        + "on conflict do nothing", classroomId, studentId);
  }

  public boolean hasOpenAssignment(long classroomId, long studentId) {
    return !db.queryForList("select 1 from aitutor.assignments a "
        + "join aitutor.assignment_students s on s.assignment_id=a.id "
        + "where a.classroom_id=? and s.student_id=? and a.status='PUBLISHED' "
        + "and s.status<>'COMPLETED' limit 1", classroomId, studentId).isEmpty();
  }

  public void removeStudent(long classroomId, long studentId) {
    db.update("delete from aitutor.classroom_students where classroom_id=? and student_id=?",
        classroomId, studentId);
  }

  public List<Map<String, Object>> content(long gradeId) {
    return db.queryForList("select l.id,'LESSON' kind,l.code,l.title,g.id grade_id "
        + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id "
        + "join aitutor.grades g on g.id=t.grade_id where l.status='PUBLISHED' and g.id=? "
        + "union all select m.id,'MATERIAL',m.code,m.title,s.id "
        + "from aitutor.learning_materials m join aitutor.lesson_materials lm on lm.material_id=m.id "
        + "join aitutor.lessons l on l.id=lm.lesson_id join aitutor.topics t on t.id=l.topic_id "
        + "join aitutor.grades s on s.id=t.grade_id "
        + "where m.status='APPROVED' and l.status='PUBLISHED' and s.id=? "
        + "union all select e.id,'EXERCISE',e.code,e.title,s.grade_id "
        + "from aitutor.exercises e join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id where e.status='APPROVED' and s.grade_id=? "
        + "and exists (select 1 from aitutor.lesson_exercises le join aitutor.lessons l "
        + "on l.id=le.lesson_id where le.exercise_id=e.id and l.status='PUBLISHED') "
        + "union all select a.id,'ASSESSMENT',a.code,a.title,s.grade_id "
        + "from aitutor.assessments a join aitutor.assessment_exercises ae on ae.assessment_id=a.id "
        + "join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "where a.status in ('PUBLISHED','ASSIGNED') and a.code is not null and s.grade_id=? "
        + "group by a.id,s.grade_id order by kind,code", gradeId, gradeId, gradeId, gradeId);
  }

  public List<Map<String, Object>> curriculum(long gradeId) {
    return db.queryForList("select l.id,l.code,l.title,s.name subject_name,t.name topic_name "
        + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id "
        + "join aitutor.subjects s on s.id=t.subject_id "
        + "where t.grade_id=? and t.status='PUBLISHED' and s.status='ACTIVE' "
        + "and l.status='PUBLISHED' order by s.id,t.order_index,l.order_index,l.id", gradeId);
  }

  public boolean approvedExercise(long exerciseId, long gradeId) {
    return !db.queryForList("select 1 from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id "
        + "where e.id=? and s.grade_id=? and e.status='APPROVED' and l.status='PUBLISHED' "
        + "and exists (select 1 from aitutor.exercise_versions v where v.exercise_id=e.id)",
        exerciseId, gradeId).isEmpty();
  }

  public boolean publishedAssessment(long assessmentId, long gradeId, long teacherId) {
    return !db.queryForList("select 1 from aitutor.assessments a "
        + "where a.id=? and a.code is not null and a.status in ('PUBLISHED','ASSIGNED') "
        + "and (a.created_by_teacher_id is null or a.created_by_teacher_id=?) "
        + "and exists (select 1 from aitutor.assessment_exercises ae "
        + "join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "where ae.assessment_id=a.id and s.grade_id=?) "
        + "and not exists (select 1 from aitutor.assessment_exercises ae "
        + "join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "where ae.assessment_id=a.id and s.grade_id<>?) "
        + "and not exists (select 1 from aitutor.assessment_exercises ae "
        + "join aitutor.exercises e on e.id=ae.exercise_id "
        + "where ae.assessment_id=a.id and (e.status<>'APPROVED' or not exists "
        + "(select 1 from aitutor.exercise_versions v where v.exercise_id=e.id)))",
        assessmentId, teacherId, gradeId, gradeId).isEmpty();
  }

  public boolean supportedAssessmentExercise(long exerciseId, long gradeId) {
    return !db.queryForList("select 1 from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where e.id=? and e.status='APPROVED' and s.grade_id=? "
        + "and v.version_number=(select max(version_number) from aitutor.exercise_versions "
        + "where exercise_id=e.id) "
        + "and v.question_data->>'type' in ("
        + "'MULTIPLE_CHOICE','TAP_TO_COUNT','DRAG_DROP','FILL_BLANK','MATCHING',"
        + "'SORTING','ORDERING','PLACE_VALUE','OPS_ACTIVITY','SPEAK_NUMBER','WRITE_NUMBER') "
        + "and exists (select 1 from aitutor.lesson_skills ls join aitutor.lessons l "
        + "on l.id=ls.lesson_id where ls.skill_id=s.id and l.status='PUBLISHED')",
        exerciseId, gradeId).isEmpty();
  }

  public int distinctSkillCount(List<Long> exerciseIds) {
    if (exerciseIds == null || exerciseIds.isEmpty()) return 0;
    String placeholders = String.join(",", java.util.Collections.nCopies(exerciseIds.size(), "?"));
    Integer count = db.queryForObject(
        "select count(distinct es.skill_id) from aitutor.exercise_skills es where es.exercise_id in ("
            + placeholders + ")",
        Integer.class,
        exerciseIds.toArray());
    return count == null ? 0 : count;
  }

  public long createAssessment(long teacherId, String title, String description,
      String code, Instant start, Instant due) {
    return db.queryForObject("insert into aitutor.assessments(title,description,status,version,"
        + "hints_allowed,code,created_by_teacher_id,start_at,due_at) "
        + "values (?,?,'PUBLISHED',1,false,?,?,?,?) returning id", Long.class,
        title, description, code, teacherId,
        start == null ? null : java.sql.Timestamp.from(start), java.sql.Timestamp.from(due));
  }

  public void addAssessmentExercise(long assessmentId, long exerciseId, int order) {
    db.update("insert into aitutor.assessment_exercises(assessment_id,exercise_id,order_index) "
        + "values (?,?,?)", assessmentId, exerciseId, order);
  }

  public long createAssignment(long teacherId, long classroomId, String title,
      String description, String kind, Instant availableFrom, Instant dueAt) {
    return db.queryForObject("insert into aitutor.assignments(teacher_id,classroom_id,title,description,"
        + "assignment_type,status,assigned_at,available_from,due_at) "
        + "values (?,?,?,?,?,'PUBLISHED',now(),?,?) returning id",
        Long.class, teacherId, classroomId, title, description, kind,
        availableFrom == null ? null : java.sql.Timestamp.from(availableFrom),
        dueAt == null ? null : java.sql.Timestamp.from(dueAt));
  }

  public void addItem(long assignmentId, String kind, long contentId, int order) {
    String column = "PRACTICE".equals(kind) ? "exercise_id" : "assessment_id";
    db.update("insert into aitutor.assignment_items(assignment_id," + column
        + ",order_index) values (?,?,?)", assignmentId, contentId, order);
  }

  public void assignStudent(long assignmentId, long studentId) {
    db.update("insert into aitutor.assignment_students(assignment_id,student_id) values (?,?)",
        assignmentId, studentId);
  }

  public List<Map<String, Object>> assignments(long teacherId, long classroomId) {
    return db.queryForList("select id,classroom_id,title,description,assignment_type,status,"
        + "assigned_at,available_from,due_at from aitutor.assignments where teacher_id=? and classroom_id=? "
        + "order by assigned_at desc,id desc", teacherId, classroomId);
  }

  public Map<String, Object> assignment(long teacherId, long assignmentId) {
    var rows = db.queryForList("select id,classroom_id,title,description,assignment_type,status,"
        + "assigned_at,available_from,due_at from aitutor.assignments where teacher_id=? and id=?",
        teacherId, assignmentId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<Long> itemIds(long assignmentId, String kind) {
    String column = "PRACTICE".equals(kind) ? "exercise_id" : "assessment_id";
    return db.queryForList("select " + column + " from aitutor.assignment_items "
        + "where assignment_id=? order by order_index", Long.class, assignmentId);
  }

  public List<Long> assignedStudentIds(long assignmentId) {
    return db.queryForList("select student_id from aitutor.assignment_students "
        + "where assignment_id=? order by student_id", Long.class, assignmentId);
  }

  public List<Map<String, Object>> studentAssignments(long studentId) {
    return db.queryForList("select a.id,a.title,a.assignment_type,c.name classroom_name,"
        + "a.available_from,a.due_at,x.status student_status,x.completed_at "
        + "from aitutor.assignment_students x join aitutor.assignments a on a.id=x.assignment_id "
        + "join aitutor.classrooms c on c.id=a.classroom_id "
        + "where x.student_id=? and a.status='PUBLISHED' order by a.assigned_at desc,a.id desc",
        studentId);
  }

  public List<String> publicContentIds(long assignmentId) {
    return db.queryForList("select coalesce(v.question_data->>'id',e.code,a.code) "
        + "from aitutor.assignment_items i "
        + "left join aitutor.exercises e on e.id=i.exercise_id "
        + "left join aitutor.exercise_versions v on v.exercise_id=i.exercise_id "
        + "and v.version_number=(select max(version_number) from aitutor.exercise_versions "
        + "where exercise_id=i.exercise_id) "
        + "left join aitutor.assessments a on a.id=i.assessment_id "
        + "where i.assignment_id=? order by i.order_index", String.class, assignmentId);
  }
}
