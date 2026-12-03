package com.aitutor.modules.admin.service;

import com.aitutor.modules.admin.repository.AdminAssessmentSetRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.service.StudentLearningService;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class AdminAssessmentSetService {
  private final AdminAuthService auth;
  private final AdminAssessmentSetRepository repo;
  private final StudentLearningService learning;
  public AdminAssessmentSetService(AdminAuthService auth, AdminAssessmentSetRepository repo, StudentLearningService learning) {
    this.auth=auth; this.repo=repo; this.learning=learning;
  }
  private long admin(HttpSession session) {
    long id=auth.mfaUser(session);
    if (!repo.activeAdmin(id)) throw new AuthenticationRequiredException();
    return id;
  }
  public List<Map<String,Object>> list(HttpSession session) { admin(session); return repo.list(); }
  @Transactional
  public List<Map<String,Object>> questions(HttpSession session,long id) { admin(session); repo.lock(id); return repo.questions(id); }
  @Transactional
  public long cloneDraft(HttpSession session,long id) {
    long actor=admin(session); var source=repo.lock(id);
    if (!"PUBLISHED".equals(source.get("status"))) throw new IllegalArgumentException("Chỉ sao chép bộ đã công bố.");
    long draft=repo.cloneDraft(source); repo.audit(actor,"ADMIN_ASSESSMENT_DRAFT_CREATED",draft); return draft;
  }
  @Transactional
  public void reorder(HttpSession session,long id,List<Long> versions) {
    long actor=admin(session); var set=repo.lock(id); requireDraft(set);
    repo.reorder(id,versions); repo.audit(actor,"ADMIN_ASSESSMENT_DRAFT_REORDERED",id);
  }
  @Transactional
  public void publish(HttpSession session,long id) {
    long actor=admin(session); var set=repo.lock(id); requireDraft(set);
    repo.publish(id);
    validate(set,id);
    repo.audit(actor,"ADMIN_ASSESSMENT_SET_PUBLISHED",id);
  }
  @Transactional
  public void select(HttpSession session,long id) {
    long actor=admin(session); var set=repo.lock(id);
    if (!"PUBLISHED".equals(set.get("status"))) throw new IllegalArgumentException("Chỉ chọn bộ đã công bố.");
    validate(set,id); repo.select(set,actor); repo.audit(actor,"ADMIN_ASSESSMENT_SET_SELECTED",id);
  }
  private void requireDraft(Map<String,Object> set) {
    if (!"DRAFT".equals(set.get("status"))) throw new IllegalArgumentException("Chỉ sửa bản nháp.");
  }
  private void validate(Map<String,Object> set,long id) {
    try { learning.validateAdminSelection(((Number)set.get("assessment_id")).longValue(),((Number)set.get("skill_id")).longValue(),((Number)set.get("lesson_id")).longValue(),id,String.valueOf(set.get("skill_code"))); }
    catch (IllegalStateException e) { throw new IllegalArgumentException("Bộ đề chưa đáp ứng quy tắc kiểm tra của skill.",e); }
  }
}
