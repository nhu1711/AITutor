package com.aitutor.testsupport;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/** Test-only user fixtures. Call from a test transaction so inserted users roll back. */
public final class DatabaseUserFixtures {
  private DatabaseUserFixtures() {}

  public static long approvedTeacher(JdbcTemplate db) {
    String suffix = UUID.randomUUID().toString().replace("-", "");
    Long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    return db.queryForObject(
        "insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at,"
            + "teacher_approval_status) values(?,?,'TEACHER','ACTIVE',?,now(),'APPROVED') returning id",
        Long.class, "db-teacher-" + suffix, "Database test teacher", gradeId);
  }

  public static long activeStudent(JdbcTemplate db) {
    String suffix = UUID.randomUUID().toString().replace("-", "");
    Long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    return db.queryForObject(
        "insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
            + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id",
        Long.class, "db-student-" + suffix, "Database test student", gradeId);
  }
}
