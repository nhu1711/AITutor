package com.aitutor.modules.admin.repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminUserRepository {
  private final JdbcTemplate db;

  public AdminUserRepository(JdbcTemplate db) {
    this.db = db;
  }

  public boolean activeAdmin(long id) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.users u "
                + "join aitutor.admin_mfa_credentials m on m.user_id=u.id "
                + "where u.id=? and u.role='ADMIN' and u.status='ACTIVE' and m.enabled_at is not null)",
            Boolean.class,
            id));
  }

  public List<Map<String, Object>> listUsers(
      String role, String status, String teacherApprovalStatus, String query) {
    var sql =
        new StringBuilder(
            "select u.id,u.username,u.email,u.full_name,u.role,u.status,u.grade_id,g.name grade_name,"
                + "u.email_verified_at,u.teacher_approval_status,u.teacher_reviewed_at,"
                + "reviewer.username teacher_reviewed_by,u.created_at "
                + "from aitutor.users u "
                + "left join aitutor.grades g on g.id=u.grade_id "
                + "left join aitutor.users reviewer on reviewer.id=u.teacher_reviewed_by "
                + "where 1=1");
    var args = new ArrayList<Object>();
    if (role != null && !role.isBlank()) {
      sql.append(" and u.role=?");
      args.add(role);
    }
    if (status != null && !status.isBlank()) {
      sql.append(" and u.status=?");
      args.add(status);
    }
    if (teacherApprovalStatus != null && !teacherApprovalStatus.isBlank()) {
      sql.append(" and u.teacher_approval_status=?");
      args.add(teacherApprovalStatus);
    }
    if (query != null && !query.isBlank()) {
      String pattern = "%" + query.trim().toLowerCase(java.util.Locale.ROOT) + "%";
      sql.append(
          " and (lower(u.username) like ? or lower(coalesce(u.email,'')) like ? "
              + "or lower(coalesce(u.full_name,'')) like ?)");
      args.add(pattern);
      args.add(pattern);
      args.add(pattern);
    }
    sql.append(
        " order by case when u.role='TEACHER' and u.teacher_approval_status='PENDING' then 0 else 1 end,"
            + "u.created_at desc,u.id desc");
    return db.queryForList(sql.toString(), args.toArray());
  }

  public Map<String, Object> findById(long id, boolean lock) {
    var rows =
        db.queryForList(
            "select u.id,u.username,u.email,u.full_name,u.role,u.status,u.grade_id,g.name grade_name,"
                + "u.email_verified_at,u.teacher_approval_status,u.teacher_reviewed_at,"
                + "reviewer.username teacher_reviewed_by,u.created_at "
                + "from aitutor.users u "
                + "left join aitutor.grades g on g.id=u.grade_id "
                + "left join aitutor.users reviewer on reviewer.id=u.teacher_reviewed_by "
                + "where u.id=?"
                + (lock ? " for update of u" : ""),
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public void updateStatus(long id, String status) {
    db.update("update aitutor.users set status=?,updated_at=now() where id=?", status, id);
  }

  public void reviewTeacher(long id, String decision, long reviewedBy) {
    db.update(
        "update aitutor.users set teacher_approval_status=?,teacher_reviewed_at=now(),"
            + "teacher_reviewed_by=?,updated_at=now() where id=?",
        decision,
        reviewedBy,
        id);
  }

  public void updateRole(long id, String role, String teacherApprovalStatus, Long reviewedBy) {
    db.update(
        "update aitutor.users set role=?,teacher_approval_status=?,"
            + "teacher_reviewed_at=case when ? is not null then now() else null end,"
            + "teacher_reviewed_by=?,updated_at=now() where id=?",
        role,
        teacherApprovalStatus,
        reviewedBy,
        reviewedBy,
        id);
  }

  public void audit(long actorId, long targetUserId, String action, String metadataJson) {
    db.update(
        "insert into aitutor.audit_logs(actor_user_id,target_user_id,action,metadata) "
            + "values(?,?,?,?::jsonb)",
        actorId,
        targetUserId,
        action,
        metadataJson);
  }
}
