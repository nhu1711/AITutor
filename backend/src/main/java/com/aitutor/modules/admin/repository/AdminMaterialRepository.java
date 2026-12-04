package com.aitutor.modules.admin.repository;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminMaterialRepository {
  private final JdbcTemplate db;

  public AdminMaterialRepository(JdbcTemplate db) {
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

  public List<Map<String, Object>> listMaterials() {
    return db.queryForList(
        "select id,code,title,material_type,description,origin,status,version,created_at "
            + "from aitutor.learning_materials order by created_at desc,id desc");
  }

  public Map<String, Object> findMaterial(long id, boolean lock) {
    var rows =
        db.queryForList(
            "select id,code,title,material_type,description,origin,status,version,created_at "
                + "from aitutor.learning_materials where id=?"
                + (lock ? " for update" : ""),
            id);
    return rows.isEmpty() ? null : rows.get(0);
  }

  public boolean codeExists(String code) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            "select exists(select 1 from aitutor.learning_materials where upper(code)=upper(?))",
            Boolean.class,
            code));
  }

  public List<Map<String, Object>> listComponents() {
    return db.queryForList(
        "select c.id,c.material_id,c.component_type,c.order_index,c.content::text content_json,"
            + "c.media_resource_id,mr.storage_url,mr.mime_type,mr.alt_text,mr.transcript,"
            + "mr.duration_seconds,mr.rights_note "
            + "from aitutor.material_components c "
            + "left join aitutor.media_resources mr on mr.id=c.media_resource_id "
            + "order by c.material_id,c.order_index,c.id");
  }

  public List<Map<String, Object>> listComponentsForMaterial(long materialId) {
    return db.queryForList(
        "select c.id,c.material_id,c.component_type,c.order_index,c.content::text content_json,"
            + "c.media_resource_id,mr.storage_url,mr.mime_type,mr.alt_text,mr.transcript,"
            + "mr.duration_seconds,mr.rights_note "
            + "from aitutor.material_components c "
            + "left join aitutor.media_resources mr on mr.id=c.media_resource_id "
            + "where c.material_id=? order by c.order_index,c.id",
        materialId);
  }

  public List<Map<String, Object>> listLessonLinks() {
    return db.queryForList(
        "select lm.material_id,lm.order_index,l.id lesson_id,l.code lesson_code,l.title lesson_title,t.name topic_name "
            + "from aitutor.lesson_materials lm "
            + "join aitutor.lessons l on l.id=lm.lesson_id "
            + "join aitutor.topics t on t.id=l.topic_id "
            + "order by lm.material_id,t.order_index,l.order_index,lm.order_index,l.id");
  }

  public List<Map<String, Object>> listHistoricalReferenceCounts() {
    return db.queryForList(
        "select material_id,sum(cnt) ref_count from ("
            + "select material_id,count(*) cnt from aitutor.assignment_items where material_id is not null group by material_id "
            + "union all "
            + "select material_id,count(*) cnt from aitutor.recommendations where material_id is not null group by material_id"
            + ") refs group by material_id");
  }

  public long historicalReferenceCount(long materialId) {
    Long count =
        db.queryForObject(
            "select (select count(*) from aitutor.assignment_items where material_id=?) "
                + "+ (select count(*) from aitutor.recommendations where material_id=?)",
            Long.class,
            materialId,
            materialId);
    return count == null ? 0L : count;
  }

  public List<Map<String, Object>> listSkillLinks() {
    return db.queryForList(
        "select ms.material_id,s.id skill_id,s.code skill_code,s.name skill_name "
            + "from aitutor.material_skills ms "
            + "join aitutor.skills s on s.id=ms.skill_id "
            + "order by ms.material_id,s.code");
  }

  public List<Map<String, Object>> listAllLessons() {
    return db.queryForList(
        "select l.id lesson_id,l.code lesson_code,l.title lesson_title,t.name topic_name "
            + "from aitutor.lessons l join aitutor.topics t on t.id=l.topic_id "
            + "where l.status<>'ARCHIVED' order by t.order_index,l.order_index,l.id");
  }

  public List<Map<String, Object>> listAllSkills() {
    return db.queryForList(
        "select id skill_id,code skill_code,name skill_name "
            + "from aitutor.skills where review_status<>'DEPRECATED' order by code");
  }

  public int countExistingLessons(List<Long> ids) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.lessons where id in (" + placeholders + ")",
            Integer.class,
            ids.toArray());
    return count == null ? 0 : count;
  }

  public int countExistingSkills(List<Long> ids) {
    if (ids == null || ids.isEmpty()) return 0;
    String placeholders = String.join(",", Collections.nCopies(ids.size(), "?"));
    Integer count =
        db.queryForObject(
            "select count(*) from aitutor.skills where id in (" + placeholders + ")",
            Integer.class,
            ids.toArray());
    return count == null ? 0 : count;
  }

  public long createMaterial(
      String code, String title, String materialType, String description, String status) {
    Long id =
        db.queryForObject(
            "insert into aitutor.learning_materials(code,title,material_type,description,origin,status,version) "
                + "values(?,?,?,?,'EDITORIAL',?,1) returning id",
            Long.class,
            code,
            title,
            materialType,
            description,
            status);
    if (id == null) throw new IllegalStateException("Không tạo được học liệu.");
    return id;
  }

  public void updateMaterial(
      long id,
      String title,
      String materialType,
      String description,
      String status,
      boolean bumpVersion) {
    db.update(
        "update aitutor.learning_materials set title=?,material_type=?,description=?,status=?,"
            + "version=case when ? then version+1 else version end where id=?",
        title,
        materialType,
        description,
        status,
        bumpVersion,
        id);
  }

  public void updateStatus(long id, String status) {
    db.update("update aitutor.learning_materials set status=? where id=?", status, id);
  }

  public long createMediaResource(
      String storageUrl,
      String mimeType,
      String altText,
      String transcript,
      BigDecimal durationSeconds,
      String rightsNote) {
    Long id =
        db.queryForObject(
            "insert into aitutor.media_resources(storage_url,mime_type,alt_text,transcript,duration_seconds,rights_note) "
                + "values(?,?,?,?,?,?) returning id",
            Long.class,
            storageUrl,
            mimeType,
            altText,
            transcript,
            durationSeconds,
            rightsNote);
    if (id == null) throw new IllegalStateException("Không lưu được tài nguyên media.");
    return id;
  }

  public void deleteComponents(long materialId) {
    db.update("delete from aitutor.material_components where material_id=?", materialId);
  }

  public void insertComponent(
      long materialId,
      String componentType,
      int orderIndex,
      String contentJson,
      Long mediaResourceId) {
    db.update(
        "insert into aitutor.material_components(material_id,component_type,order_index,content,media_resource_id) "
            + "values(?,?,?,?::jsonb,?)",
        materialId,
        componentType,
        orderIndex,
        contentJson,
        mediaResourceId);
  }

  public void replaceLessons(long materialId, Map<Long, Integer> lessonOrders) {
    db.update("delete from aitutor.lesson_materials where material_id=?", materialId);
    for (var entry : lessonOrders.entrySet()) {
      long lessonId = entry.getKey();
      Integer requestedOrder = entry.getValue();
      int resolvedOrder;
      if (requestedOrder != null) {
        resolvedOrder = requestedOrder;
      } else {
        Integer nextOrder =
            db.queryForObject(
                "select coalesce(max(order_index),0)+1 from aitutor.lesson_materials where lesson_id=?",
                Integer.class,
                lessonId);
        resolvedOrder = nextOrder == null ? 1 : nextOrder;
      }
      db.update(
          "insert into aitutor.lesson_materials(lesson_id,material_id,order_index) values(?,?,?) "
              + "on conflict(lesson_id,material_id) do update set order_index=excluded.order_index",
          lessonId,
          materialId,
          resolvedOrder);
    }
  }

  public void replaceSkills(long materialId, List<Long> skillIds) {
    db.update("delete from aitutor.material_skills where material_id=?", materialId);
    for (long skillId : skillIds) {
      db.update(
          "insert into aitutor.material_skills(material_id,skill_id) values(?,?) on conflict do nothing",
          materialId,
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
