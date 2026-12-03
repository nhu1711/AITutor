package com.aitutor.modules.admin.repository;

import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("database")
public class AdminAssessmentSetRepository {
  private final JdbcTemplate db;
  public AdminAssessmentSetRepository(JdbcTemplate db) { this.db = db; }

  public boolean activeAdmin(long id) {
    return Boolean.TRUE.equals(db.queryForObject("select exists(select 1 from aitutor.users u join aitutor.admin_mfa_credentials m on m.user_id=u.id where u.id=? and u.role='ADMIN' and u.status='ACTIVE' and m.enabled_at is not null)", Boolean.class, id));
  }
  public List<Map<String,Object>> list() {
    return db.queryForList("select q.id,q.assessment_id,q.skill_id,q.lesson_id,q.set_code,q.version_number,q.status,s.code skill_code,s.name skill_name,a.title assessment_title, "
        + "(select count(*) from aitutor.assessment_set_questions x where x.question_set_id=q.id) question_count, "
        + "coalesce(sel.question_set_id=q.id, q.set_code='A' and q.status='PUBLISHED' and q.version_number=1) selected "
        + "from aitutor.assessment_question_sets q join aitutor.skills s on s.id=q.skill_id join aitutor.assessments a on a.id=q.assessment_id "
        + "left join aitutor.assessment_set_selections sel on sel.assessment_id=q.assessment_id "
        + "where s.code in ('NUM-01','NUM-02','NUM-03','NUM-04','NUM-05','NUM-06','NUM-07','NUM-08','NUM-09','NUM-10','NUM-11','NUM-12','NUM-13','NUM-14','NUM-15','NUM-16','OPS-01','OPS-02','OPS-03','OPS-04','OPS-05','OPS-06','OPS-07','OPS-08','OPS-09') order by s.code,q.set_code,q.version_number desc");
  }
  public Map<String,Object> lock(long id) {
    var rows = db.queryForList("select q.*,s.code skill_code from aitutor.assessment_question_sets q join aitutor.skills s on s.id=q.skill_id where q.id=? and s.code in ('NUM-01','NUM-02','NUM-03','NUM-04','NUM-05','NUM-06','NUM-07','NUM-08','NUM-09','NUM-10','NUM-11','NUM-12','NUM-13','NUM-14','NUM-15','NUM-16','OPS-01','OPS-02','OPS-03','OPS-04','OPS-05','OPS-06','OPS-07','OPS-08','OPS-09') for update of q", id);
    if (rows.size()!=1) throw new IllegalArgumentException("Không tìm thấy bộ đề.");
    return rows.get(0);
  }
  public List<Map<String,Object>> questions(long id) {
    return db.queryForList("select q.exercise_id,q.exercise_version_id,q.order_index,q.points,e.code,e.title,v.question_data->>'displayedNumber' displayed_number from aitutor.assessment_set_questions q join aitutor.exercises e on e.id=q.exercise_id join aitutor.exercise_versions v on v.id=q.exercise_version_id where q.question_set_id=? order by q.order_index", id);
  }
  public long cloneDraft(Map<String,Object> source) {
    long assessment=((Number)source.get("assessment_id")).longValue();
    db.queryForObject("select id from aitutor.assessments where id=? for update", Long.class, assessment);
    Long id=db.queryForObject("insert into aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) select assessment_id,skill_id,lesson_id,set_code,(select coalesce(max(version_number),0)+1 from aitutor.assessment_question_sets where assessment_id=? and set_code=?),policy_version from aitutor.assessment_question_sets where id=? returning id", Long.class, assessment,source.get("set_code"),source.get("id"));
    if (id == null) throw new IllegalStateException("Không tạo được bản nháp.");
    db.update("insert into aitutor.assessment_set_questions(question_set_id,order_index,exercise_id,exercise_version_id,points) select ?,order_index,exercise_id,exercise_version_id,points from aitutor.assessment_set_questions where question_set_id=?",id,source.get("id"));
    return id;
  }
  public void reorder(long id, List<Long> versions) {
    var old=questions(id);
    var byVersion=new java.util.HashMap<Long,Map<String,Object>>();
    for (var row:old) byVersion.put(((Number)row.get("exercise_version_id")).longValue(),row);
    if (versions.size()!=old.size() || new java.util.HashSet<>(versions).size()!=old.size() || !byVersion.keySet().equals(new java.util.HashSet<>(versions)))
      throw new IllegalArgumentException("Danh sách câu hỏi không hợp lệ.");
    db.update("delete from aitutor.assessment_set_questions where question_set_id=?",id);
    for (int i=0;i<versions.size();i++) { var row=byVersion.get(versions.get(i));
      db.update("insert into aitutor.assessment_set_questions(question_set_id,order_index,exercise_id,exercise_version_id,points) values(?,?,?,?,?)", id,i+1,row.get("exercise_id"),row.get("exercise_version_id"),row.get("points")); }
  }
  public void publish(long id) { db.update("update aitutor.assessment_question_sets set status='PUBLISHED' where id=?",id); }
  public void select(Map<String,Object> set,long actor) {
    db.update("insert into aitutor.assessment_set_selections(assessment_id,question_set_id,skill_id,lesson_id,selected_by) values(?,?,?,?,?) on conflict(assessment_id) do update set question_set_id=excluded.question_set_id,skill_id=excluded.skill_id,lesson_id=excluded.lesson_id,selected_by=excluded.selected_by,selected_at=now()",set.get("assessment_id"),set.get("id"),set.get("skill_id"),set.get("lesson_id"),actor);
  }
  public void audit(long actor,String action,long setId) {
    db.update("insert into aitutor.audit_logs(actor_user_id,action,metadata) values(?,?,jsonb_build_object('questionSetId',?::bigint))",actor,action,setId);
  }
}
