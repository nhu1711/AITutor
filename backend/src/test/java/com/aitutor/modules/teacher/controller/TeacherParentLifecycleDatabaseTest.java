package com.aitutor.modules.teacher.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.transaction.Transactional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Cross-role lifecycle rules: work that has not opened yet is not counted as owed, removing a
 * student withdraws only untouched open work, and pending suggestions for a student who left the
 * class are not offered for review.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class TeacherParentLifecycleDatabaseTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;

  private String suffix;
  private long gradeId;
  private long teacherId;
  private long studentId;
  private long parentId;
  private long classId;

  @BeforeEach
  void fixture() {
    suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    gradeId = db.queryForObject("select id from aitutor.grades where grade_number=1", Long.class);
    teacherId = user("life-teacher", "TEACHER", null, "APPROVED");
    studentId = user("life-student", "STUDENT", gradeId, "NOT_APPLICABLE");
    parentId = user("life-parent", "PARENT", null, "NOT_APPLICABLE");
    classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values('Lifecycle',?,?,?) returning id", Long.class, "LIFE-" + suffix, gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);
    db.update("insert into aitutor.parent_student_links(parent_id,student_id) values(?,?)", parentId, studentId);
  }

  private long user(String name, String role, Long grade, String approval) {
    return db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at,"
        + "teacher_approval_status) values(?,?,?,'ACTIVE',?,now(),?) returning id", Long.class,
        name + "-" + suffix, name, role, grade, approval);
  }

  /** Practice assignment for the fixture student; times are SQL interval offsets from now. */
  private long assignment(String title, String availableIn, String dueIn, String studentStatus) {
    long id = db.queryForObject("insert into aitutor.assignments(teacher_id,classroom_id,title,assignment_type,status,"
        + "assigned_at,available_from,due_at) values(?,?,?,'PRACTICE','PUBLISHED',now()-interval '1 day',"
        + "case when ?::text is null then null else now()+(?::interval) end,"
        + "case when ?::text is null then null else now()+(?::interval) end) returning id", Long.class,
        teacherId, classId, title, availableIn, availableIn, dueIn, dueIn);
    db.update("insert into aitutor.assignment_students(assignment_id,student_id,status,completed_at) "
        + "values(?,?,?,case when ?='COMPLETED' then now() end)", id, studentId, studentStatus, studentStatus);
    return id;
  }

  private MockHttpSession session(long id) {
    var session = new MockHttpSession();
    session.setAttribute("userId", id);
    return session;
  }

  @Test
  void workThatHasNotOpenedYetIsNotCountedAsOwed() throws Exception {
    assignment("Done", null, "3 days", "COMPLETED");
    assignment("Open", null, "3 days", "ASSIGNED");
    assignment("Next week", "2 days", "9 days", "ASSIGNED");

    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId).session(session(teacherId)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.students[0].assignedWork").value(2))
        .andExpect(jsonPath("$.students[0].completedWork").value(1));
    mvc.perform(get("/api/v1/parent/children/{id}/report", studentId).session(session(parentId)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.assignedWork").value(2))
        .andExpect(jsonPath("$.completedWork").value(1));
    // The scheduled one is still listed for the parent, just not counted.
    mvc.perform(get("/api/v1/parent/children/{id}/assignments", studentId).session(session(parentId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
  }

  @Test
  void removingAStudentWithdrawsOnlyUntouchedOpenWork() throws Exception {
    long untouched = assignment("Untouched", null, "3 days", "ASSIGNED");
    long scheduled = assignment("Scheduled", "2 days", "9 days", "ASSIGNED");
    long expired = assignment("Expired", null, "-1 day", "ASSIGNED");
    long done = assignment("Done", null, "3 days", "COMPLETED");

    mvc.perform(delete("/api/v1/teacher/classes/{classId}/students/{studentId}", classId, studentId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isNoContent());

    String count = "select count(*) from aitutor.assignment_students where assignment_id=? and student_id=?";
    assertEquals(0, db.queryForObject(count, Integer.class, untouched, studentId));
    assertEquals(0, db.queryForObject(count, Integer.class, scheduled, studentId));
    assertEquals(1, db.queryForObject(count, Integer.class, expired, studentId), "expired work stays as history");
    assertEquals(1, db.queryForObject(count, Integer.class, done, studentId), "completed work stays as history");
  }

  @Test
  void startedOpenWorkStillBlocksRemoval() throws Exception {
    long started = assignment("Started", null, "3 days", "IN_PROGRESS");
    var exercise = db.queryForMap("select e.id,v.id version_id,le.lesson_id from aitutor.exercises e "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "where e.status='APPROVED' order by e.id limit 1");
    db.update("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,assignment_id,context,"
        + "status,is_correct,score,started_at,submitted_at) values(?,?,?,?,?,'PRACTICE','SUBMITTED',true,1,"
        + "now()-interval '2 minutes',now()-interval '1 minute')", studentId, exercise.get("id"),
        exercise.get("version_id"), exercise.get("lesson_id"), started);

    mvc.perform(delete("/api/v1/teacher/classes/{classId}/students/{studentId}", classId, studentId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isBadRequest());
  }

  @Test
  void pendingSuggestionsForAStudentWhoLeftAreNotOffered() throws Exception {
    long skillId = db.queryForObject("select id from aitutor.skills where code='NUM-01' and grade_id=?", Long.class, gradeId);
    db.update("insert into aitutor.recommendations(student_id,skill_id,reason,recommendation_type,status,teacher_id,"
        + "classroom_id,recommendation_key) values(?,?,'fixture','REVIEW','PENDING',?,?,?)",
        studentId, skillId, teacherId, classId, "life-pending-" + suffix);
    db.update("insert into aitutor.recommendations(student_id,skill_id,reason,recommendation_type,status,teacher_id,"
        + "classroom_id,recommendation_key,reviewed_at) values(?,?,'fixture','REVIEW','REJECTED',?,?,?,now())",
        studentId, skillId, teacherId, classId, "life-rejected-" + suffix);
    db.update("delete from aitutor.classroom_students where classroom_id=? and student_id=?", classId, studentId);

    mvc.perform(get("/api/v1/teacher/classes/{id}/recommendations", classId).session(session(teacherId)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].status").value("REJECTED"));
  }
}
