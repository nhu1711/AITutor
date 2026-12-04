package com.aitutor.modules.admin.repository;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminErrorTypeRepository {
  private final JdbcTemplate db;

  public AdminErrorTypeRepository(JdbcTemplate db) {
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

  public List<Map<String, Object>> listErrorTypes() {
    return db.queryForList(
        "select et.id,et.code,et.name,et.description,"
            + "(select count(*) from aitutor.error_evidences ee where ee.error_type_id=et.id) evidence_count "
            + "from aitutor.error_types et order by et.code,et.id");
  }

  public Map<String, Object> findById(long id, boolean lock) {
    var rows =
        db.queryForList(
            "select et.id,et.code,et.name,et.description,"
                + "(select count(*) from aitutor.error_evidences ee where ee.error_type_id=et.id) evidence_count "
                + "from aitutor.error_types et where et.id=?"
                + (lock ? " for update of et" : ""),
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean codeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.error_types where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public List<Map<String, Object>> listMappings() {
    return db.queryForList(
        "select m.error_type_id,s.id skill_id,s.code skill_code,s.name skill_name,"
            + "topic_info.topic_name "
            + "from aitutor.error_type_skills m "
            + "join aitutor.skills s on s.id=m.skill_id "
            + "left join lateral (select t.name topic_name from aitutor.lesson_skills ls "
            + "join aitutor.lessons l on l.id=ls.lesson_id "
            + "join aitutor.topics t on t.id=l.topic_id "
            + "where ls.skill_id=s.id order by t.order_index,l.order_index limit 1) topic_info on true "
            + "order by m.error_type_id,s.code");
  }

  public List<Map<String, Object>> listMappingsForErrorType(long errorTypeId) {
    return db.queryForList(
        "select m.error_type_id,s.id skill_id,s.code skill_code,s.name skill_name,"
            + "topic_info.topic_name "
            + "from aitutor.error_type_skills m "
            + "join aitutor.skills s on s.id=m.skill_id "
            + "left join lateral (select t.name topic_name from aitutor.lesson_skills ls "
            + "join aitutor.lessons l on l.id=ls.lesson_id "
            + "join aitutor.topics t on t.id=l.topic_id "
            + "where ls.skill_id=s.id order by t.order_index,l.order_index limit 1) topic_info on true "
            + "where m.error_type_id=? order by s.code",
        errorTypeId);
  }

  public List<Map<String, Object>> listSkills() {
    return db.queryForList(
        "select s.id,s.code,s.name,s.review_status,topic_info.topic_name "
            + "from aitutor.skills s "
            + "left join lateral (select t.name topic_name from aitutor.lesson_skills ls "
            + "join aitutor.lessons l on l.id=ls.lesson_id "
            + "join aitutor.topics t on t.id=l.topic_id "
            + "where ls.skill_id=s.id order by t.order_index,l.order_index limit 1) topic_info on true "
            + "where s.review_status<>'DEPRECATED' order by s.code");
  }

  public long create(String code, String name, String description) {
    Long id =
        db.queryForObject(
            "insert into aitutor.error_types(code,name,description) values(?,?,?) returning id",
            Long.class,
            code,
            name,
            description);
    if (id == null) throw new IllegalStateException("Không thể tạo loại lỗi mới.");
    return id;
  }

  public void update(long id, String name, String description) {
    db.update(
        "update aitutor.error_types set name=?,description=? where id=?", name, description, id);
  }

  public long evidenceCount(long id) {
    Long count =
        db.queryForObject(
            "select count(*) from aitutor.error_evidences where error_type_id=?", Long.class, id);
    return count == null ? 0L : count;
  }

  public void delete(long id) {
    db.update("delete from aitutor.error_types where id=?", id);
  }

  public int countExistingSkills(List<Long> skillIds) {
    if (skillIds == null || skillIds.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(skillIds.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.skills where id in (" + placeholders + ")",
            Integer.class,
            skillIds.toArray());
    return count == null ? 0 : count;
  }

  public void replaceSkills(long errorTypeId, List<Long> skillIds) {
    db.update("delete from aitutor.error_type_skills where error_type_id=?", errorTypeId);
    for (long skillId : skillIds) {
      db.update(
          "insert into aitutor.error_type_skills(error_type_id,skill_id) values(?,?) "
              + "on conflict do nothing",
          errorTypeId,
          skillId);
    }
  }

  public void audit(long actorId, String action, String metadataJson) {
    db.update(
        "insert into aitutor.audit_logs(actor_user_id,action,metadata) values(?,?,?::jsonb)",
        actorId,
        action,
        metadataJson);
  }
}
