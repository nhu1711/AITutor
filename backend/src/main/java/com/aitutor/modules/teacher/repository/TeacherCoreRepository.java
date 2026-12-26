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
  /**
   * Seed material (V8) whose title only repeats the lesson. Student still loads it by code, so it is never deleted;
   * the teacher library hides it only while the lesson has another approved material, otherwise "Học bài" would be empty.
   */
  private static final String HIDDEN_MATERIAL_CODE = "MAT-NUM-COUNT";
  private static final String NOT_REDUNDANT_MATERIAL = "(m.code<>'" + HIDDEN_MATERIAL_CODE + "' or exists (select 1 "
      + "from aitutor.lesson_materials other join aitutor.learning_materials om on om.id=other.material_id "
      + "where other.lesson_id=lm.lesson_id and om.id<>m.id and om.status='APPROVED'))";
  private final JdbcTemplate db;

  public TeacherCoreRepository(JdbcTemplate db) { this.db = db; }

  public String teacherName(long teacherId) {
    var rows = db.queryForList("select nullif(btrim(full_name),'') from aitutor.users where id=?", String.class, teacherId);
    return rows.isEmpty() ? null : rows.get(0);
  }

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
    return db.queryForList("select u.id,u.username,coalesce(nullif(btrim(u.full_name),''),u.username) full_name,u.grade_id "
        + "from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id "
        + "where cs.classroom_id=? order by coalesce(nullif(btrim(u.full_name),''),u.username),u.id", classroomId);
  }

  public Map<String, Object> activeStudent(String username) {
    var rows = db.queryForList("select id,username,coalesce(nullif(btrim(full_name),''),username) full_name,grade_id "
        + "from aitutor.users where lower(username)=lower(?) and role='STUDENT' and status='ACTIVE' "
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

  /**
   * True when the student has started (an Attempt or AssessmentSession exists) but not completed
   * an assignment of this class that is still open for work. Expired, closed and untouched
   * assignments do not block removal.
   */
  public boolean hasOpenAssignment(long classroomId, long studentId) {
    return !db.queryForList("select 1 from aitutor.assignments a "
        + "join aitutor.assignment_students s on s.assignment_id=a.id "
        + "where a.classroom_id=? and s.student_id=? and a.status='PUBLISHED' "
        + "and s.status<>'COMPLETED' and (a.due_at is null or a.due_at>now()) "
        + "and (exists(select 1 from aitutor.attempts t where t.assignment_id=a.id and t.student_id=s.student_id) "
        + "or exists(select 1 from aitutor.assessment_sessions x where x.assignment_id=a.id and x.student_id=s.student_id)) "
        + "limit 1", classroomId, studentId).isEmpty();
  }

  /**
   * Removes the student from the roster and withdraws only the open assignments of this class the
   * student never started, so they stop appearing for the student and parent. Started, completed,
   * closed and expired assignments stay as learning history.
   */
  public void removeStudent(long classroomId, long studentId) {
    db.update("delete from aitutor.assignment_students s using aitutor.assignments a "
        + "where a.id=s.assignment_id and a.classroom_id=? and s.student_id=? and a.status='PUBLISHED' "
        + "and s.status='ASSIGNED' and (a.due_at is null or a.due_at>now()) "
        + "and not exists(select 1 from aitutor.attempts t where t.assignment_id=a.id and t.student_id=s.student_id) "
        + "and not exists(select 1 from aitutor.assessment_sessions x where x.assignment_id=a.id and x.student_id=s.student_id)",
        classroomId, studentId);
    db.update("delete from aitutor.classroom_students where classroom_id=? and student_id=?",
        classroomId, studentId);
  }

  public List<Map<String, Object>> content(long gradeId) {
    return db.queryForList("select l.id,'LESSON' kind,l.code,l.title,g.id grade_id,"
        + "sub.name subject_name,t.name topic_name,l.code lesson_code,l.title lesson_title,"
        + "sk.code skill_code,sk.name skill_name,cast(null as text) exercise_type,"
        + "cast(null as text) active_set_code,cast(null as int) active_set_version "
        + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id "
        + "join aitutor.subjects sub on sub.id=t.subject_id "
        + "join aitutor.grades g on g.id=t.grade_id "
        + "left join lateral (select s.code,s.name from aitutor.lesson_skills ls "
        + "join aitutor.skills s on s.id=ls.skill_id where ls.lesson_id=l.id order by s.code limit 1) sk on true "
        + "where l.status='PUBLISHED' and g.id=? "
        + "union all select m.id,'MATERIAL',m.code,m.title,g.id,"
        + "sub.name,t.name,l.code,l.title,sk.code,sk.name,cast(null as text),"
        + "cast(null as text),cast(null as int) "
        + "from aitutor.learning_materials m join aitutor.lesson_materials lm on lm.material_id=m.id "
        + "join aitutor.lessons l on l.id=lm.lesson_id join aitutor.topics t on t.id=l.topic_id "
        + "join aitutor.subjects sub on sub.id=t.subject_id "
        + "join aitutor.grades g on g.id=t.grade_id "
        + "left join lateral (select s.code,s.name from aitutor.lesson_skills ls "
        + "join aitutor.skills s on s.id=ls.skill_id where ls.lesson_id=l.id order by s.code limit 1) sk on true "
        + "where m.status='APPROVED' and " + NOT_REDUNDANT_MATERIAL + " and l.status='PUBLISHED' and g.id=? "
        + "union all select e.id,'EXERCISE',e.code,e.title,s.grade_id,"
        + "les.subject_name,les.topic_name,les.lesson_code,les.lesson_title,"
        + "s.code,s.name,ver.exercise_type,"
        + "cast(null as text),cast(null as int) "
        + "from aitutor.exercises e join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "join lateral (select sub.name subject_name,t.name topic_name,l.code lesson_code,l.title lesson_title "
        + "from aitutor.lesson_exercises le join aitutor.lessons l on l.id=le.lesson_id "
        + "join aitutor.topics t on t.id=l.topic_id join aitutor.subjects sub on sub.id=t.subject_id "
        + "where le.exercise_id=e.id and l.status='PUBLISHED' order by t.order_index,l.order_index,l.id limit 1) les on true "
        + "left join lateral (select v.question_data->>'type' exercise_type from aitutor.exercise_versions v "
        + "where v.exercise_id=e.id order by v.version_number desc limit 1) ver on true "
        + "where e.status='APPROVED' and s.grade_id=? "
        + "union all select a.id,'ASSESSMENT',a.code,a.title,meta.grade_id,"
        + "meta.subject_name,meta.topic_name,meta.lesson_code,meta.lesson_title,"
        + "meta.skill_code,meta.skill_name,cast(null as text),"
        + "active_set.set_code,active_set.version_number "
        + "from aitutor.assessments a "
        + "join lateral (select s.grade_id,s.code skill_code,s.name skill_name,"
        + "sub.name subject_name,t.name topic_name,l.code lesson_code,l.title lesson_title "
        + "from aitutor.assessment_exercises ae join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "left join aitutor.lesson_skills ls on ls.skill_id=s.id "
        + "left join aitutor.lessons l on l.id=ls.lesson_id and l.status='PUBLISHED' "
        + "left join aitutor.topics t on t.id=l.topic_id "
        + "left join aitutor.subjects sub on sub.id=t.subject_id "
        + "where ae.assessment_id=a.id and s.grade_id=? order by ae.order_index,s.code limit 1) meta on true "
        + "left join lateral (select qs.set_code,qs.version_number "
        + "from aitutor.assessment_question_sets qs "
        + "left join aitutor.assessment_set_selections sel "
        + "on sel.question_set_id=qs.id and sel.assessment_id=qs.assessment_id "
        + "where qs.assessment_id=a.id and qs.status='PUBLISHED' "
        + "order by (sel.question_set_id is not null) desc,"
        + "(qs.set_code='A' and qs.version_number=1) desc,qs.set_code,qs.version_number desc limit 1) active_set on true "
        + "where a.status in ('PUBLISHED','ASSIGNED') and a.code is not null "
        + "order by kind,skill_code nulls last,code", gradeId, gradeId, gradeId, gradeId);
  }

  public List<Map<String, Object>> curriculum(long gradeId) {
    return db.queryForList("select l.id,l.code,l.title,s.name subject_name,t.name topic_name "
        + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id "
        + "join aitutor.subjects s on s.id=t.subject_id "
        + "where t.grade_id=? and t.status='PUBLISHED' and s.status='ACTIVE' "
        + "and l.status='PUBLISHED' order by s.id,t.order_index,l.order_index,l.id", gradeId);
  }

  public Map<String, Object> approvedMaterial(long gradeId, long materialId) {
    var rows = db.queryForList("select distinct m.id,m.code,m.title,m.material_type,m.description "
        + "from aitutor.learning_materials m "
        + "join aitutor.lesson_materials lm on lm.material_id=m.id "
        + "join aitutor.lessons l on l.id=lm.lesson_id "
        + "join aitutor.topics t on t.id=l.topic_id "
        + "where m.id=? and m.status='APPROVED' and " + NOT_REDUNDANT_MATERIAL + " and l.status='PUBLISHED' "
        + "and t.grade_id=? and t.status='PUBLISHED'", materialId, gradeId);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public List<Map<String, Object>> materialComponents(long materialId) {
    return db.queryForList("select c.component_type,c.order_index,c.content->>'text' text,"
        + "mr.storage_url,mr.alt_text,mr.transcript "
        + "from aitutor.material_components c "
        + "left join aitutor.media_resources mr on mr.id=c.media_resource_id "
        + "where c.material_id=? order by c.order_index,c.id", materialId);
  }

  /** Mirrors the current approved exercise version used by Student. The answer key stays server-side. */
  public List<Map<String, Object>> exerciseQuestionPreview(long exerciseId, long gradeId) {
    return db.queryForList("select e.id,e.code,e.title,e.title content_title,v.version_number,v.question_data::text question_json "
        + "from aitutor.exercises e join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where e.id=? and s.grade_id=? and e.status='APPROVED' and l.status='PUBLISHED' "
        + "and v.version_number=(select max(version_number) from aitutor.exercise_versions where exercise_id=e.id) "
        + "order by l.id,s.code limit 1", exerciseId, gradeId);
  }

  /** Uses the currently selected published set, falling back to the default published set. */
  public List<Map<String, Object>> assessmentQuestionPreviews(long assessmentId) {
    var published = db.queryForList("select e.id,e.code,e.title,a.title content_title,v.version_number,v.question_data::text question_json "
        + "from aitutor.assessments a join aitutor.assessment_question_sets qs on qs.assessment_id=a.id "
        + "join aitutor.assessment_set_questions sq on sq.question_set_id=qs.id "
        + "join aitutor.exercises e on e.id=sq.exercise_id "
        + "join aitutor.exercise_versions v on v.id=sq.exercise_version_id and v.exercise_id=e.id "
        + "where qs.id=(select candidate.id from aitutor.assessment_question_sets candidate "
        + "left join aitutor.assessment_set_selections sel on sel.question_set_id=candidate.id "
        + "and sel.assessment_id=candidate.assessment_id where candidate.assessment_id=? "
        + "and candidate.status='PUBLISHED' order by (sel.question_set_id is not null) desc,"
        + "(candidate.set_code='A' and candidate.version_number=1) desc,candidate.set_code,"
        + "candidate.version_number desc limit 1) and a.id=? "
        + "order by case when a.code in ('assessment-skill-num-02','assessment-skill-num-03') then e.code end, sq.order_index", assessmentId, assessmentId);
    if (!published.isEmpty()) return published;
    // Older NUM-01/02/03 assessments use assessment_exercises without a versioned set.
    return db.queryForList("select e.id,e.code,e.title,a.title content_title,v.version_number,v.question_data::text question_json "
        + "from aitutor.assessments a join aitutor.assessment_exercises ae on ae.assessment_id=a.id "
        + "join aitutor.exercises e on e.id=ae.exercise_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where a.id=? and e.status='APPROVED' "
        + "and (a.code <> 'assessment-num-01-a' or e.code like 'ASMT-N01-0%') "
        + "and v.version_number=(select max(version_number) "
        + "from aitutor.exercise_versions where exercise_id=e.id) "
        + "order by case when a.code in ('assessment-skill-num-02','assessment-skill-num-03') then e.code end, ae.order_index", assessmentId);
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
        + "and s.code not in ('NUM-02','NUM-03') "
        + "and v.version_number=(select max(version_number) from aitutor.exercise_versions "
        + "where exercise_id=e.id) "
        + "and v.question_data->>'type' in ("
        + "'MULTIPLE_CHOICE','TAP_TO_COUNT','DRAG_DROP','FILL_BLANK','MATCHING',"
        + "'SORTING','ORDERING','PLACE_VALUE','OPS_ACTIVITY','SPEAK_NUMBER','WRITE_NUMBER') "
        + "and exists (select 1 from aitutor.lesson_skills ls join aitutor.lessons l "
        + "on l.id=ls.lesson_id where ls.skill_id=s.id and l.status='PUBLISHED')",
        exerciseId, gradeId).isEmpty();
  }

  public boolean hasElevenQuestionSkill(List<Long> exerciseIds) {
    if (exerciseIds == null || exerciseIds.isEmpty()) return false;
    String placeholders = String.join(",", java.util.Collections.nCopies(exerciseIds.size(), "?"));
    return !db.queryForList(
        "select 1 from aitutor.exercise_skills es join aitutor.skills s on s.id=es.skill_id "
            + "where es.exercise_id in (" + placeholders + ") and s.code in ('NUM-02','NUM-03') limit 1",
        exerciseIds.toArray()).isEmpty();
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

  public List<Map<String, Object>> similarCandidates(long teacherId, long studentId,
      String kind, Instant recentSince) {
    return similarCandidates(teacherId, studentId, kind, recentSince, null);
  }

  public List<Map<String, Object>> similarCandidates(long teacherId, long studentId,
      String kind, Instant recentSince, Long excludedAssignmentId) {
    String exclusion = excludedAssignmentId == null ? "" : " and a.id<>?";
    String sql = "select a.id assignment_id,a.title assignment_title,"
        + "coalesce(nullif(btrim(u.full_name),''),u.username) student_name,"
        + "i.exercise_id,i.assessment_id from aitutor.assignment_students recipient "
        + "join aitutor.users u on u.id=recipient.student_id "
        + "join aitutor.assignments a on a.id=recipient.assignment_id "
        + "join aitutor.assignment_items i on i.assignment_id=a.id "
        + "where recipient.student_id=? and a.teacher_id=? and a.assignment_type=? "
        + "and ((a.status='PUBLISHED' and recipient.status in ('ASSIGNED','IN_PROGRESS') "
        + "and (a.due_at is null or a.due_at>now())) or a.assigned_at>=?) "
        + exclusion + " order by a.assigned_at desc,a.id desc";
    if (excludedAssignmentId == null)
      return db.queryForList(sql, studentId, teacherId, kind,
          java.sql.Timestamp.from(recentSince));
    return db.queryForList(sql, studentId, teacherId, kind,
        java.sql.Timestamp.from(recentSince), excludedAssignmentId);
  }

  public Map<Long, String> contentSkills(String kind, long contentId) {
    String sql = "PRACTICE".equals(kind)
        ? "select distinct s.id,s.name from aitutor.exercise_skills es "
            + "join aitutor.skills s on s.id=es.skill_id where es.exercise_id=?"
        : "select distinct s.id,s.name from aitutor.assessment_exercises ae "
            + "join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
            + "join aitutor.skills s on s.id=es.skill_id where ae.assessment_id=?";
    Map<Long, String> result = new java.util.LinkedHashMap<>();
    for (var row : db.queryForList(sql, contentId))
      result.put(((Number) row.get("id")).longValue(), String.valueOf(row.get("name")));
    return result;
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

  public void updatePracticeAssignment(long teacherId, long assignmentId, String title,
      String description, Instant availableFrom, Instant dueAt) {
    db.update("update aitutor.assignments set title=?,description=?,available_from=?,due_at=? "
            + "where id=? and teacher_id=? and assignment_type='PRACTICE' and status='PUBLISHED'",
        title, description, timestamp(availableFrom), timestamp(dueAt), assignmentId, teacherId);
  }

  public boolean hasLearningHistory(long assignmentId) {
    return !db.queryForList("select 1 where exists (select 1 from aitutor.attempts "
        + "where assignment_id=?) or exists (select 1 from aitutor.assessment_sessions "
        + "where assignment_id=?) limit 1", assignmentId, assignmentId).isEmpty();
  }

  public void replacePracticeItems(long assignmentId, List<Long> exerciseIds) {
    db.update("delete from aitutor.assignment_items where assignment_id=?", assignmentId);
    int order = 0;
    for (long exerciseId : exerciseIds) addItem(assignmentId, "PRACTICE", exerciseId, ++order);
  }

  public void replaceAssignmentStudents(long assignmentId, List<Long> studentIds) {
    db.update("delete from aitutor.assignment_students where assignment_id=?", assignmentId);
    for (long studentId : studentIds) assignStudent(assignmentId, studentId);
  }

  public void closeAssignment(long teacherId, long assignmentId) {
    db.update("update aitutor.assignments set status='CLOSED' "
        + "where id=? and teacher_id=? and status='PUBLISHED'", assignmentId, teacherId);
  }

  private java.sql.Timestamp timestamp(Instant value) {
    return value == null ? null : java.sql.Timestamp.from(value);
  }

  public List<Map<String, Object>> assignments(long teacherId, long classroomId) {
    // "review" marks work handed out from a recommendation (the teacher's personalised review), so the app can list it apart from plain practice.
    return db.queryForList("select a.id,a.classroom_id,a.title,a.description,a.assignment_type,a.status,"
        + "a.assigned_at,a.available_from,a.due_at,"
        + "exists(select 1 from aitutor.recommendations r where r.assignment_id=a.id) review "
        + "from aitutor.assignments a where a.teacher_id=? and a.classroom_id=? "
        + "order by a.assigned_at desc,a.id desc", teacherId, classroomId);
  }

  public Map<String, Object> assignment(long teacherId, long assignmentId) {
    return assignment(teacherId, assignmentId, false);
  }

  public Map<String, Object> assignment(long teacherId, long assignmentId, boolean lock) {
    var rows = db.queryForList("select a.id,a.classroom_id,a.title,a.description,a.assignment_type,a.status,"
        + "a.assigned_at,a.available_from,a.due_at,"
        + "exists(select 1 from aitutor.recommendations r where r.assignment_id=a.id) review "
        + "from aitutor.assignments a where a.teacher_id=? and a.id=?"
        + (lock ? " for update of a" : ""),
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
        + "a.available_from,a.due_at,x.status student_status,x.completed_at,"
        + "exists(select 1 from aitutor.recommendations r where r.assignment_id=a.id) review "
        + "from aitutor.assignment_students x join aitutor.assignments a on a.id=x.assignment_id "
        + "join aitutor.classrooms c on c.id=a.classroom_id "
        + "where x.student_id=? and (a.status='PUBLISHED' or "
        + "(a.status='CLOSED' and x.status='IN_PROGRESS')) "
        + "order by a.assigned_at desc,a.id desc",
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
