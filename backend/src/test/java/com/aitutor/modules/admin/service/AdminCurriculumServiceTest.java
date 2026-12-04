package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateTopicRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.LessonSkillInput;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateLessonRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateSkillRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateSubjectRequest;
import com.aitutor.modules.admin.repository.AdminCurriculumRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AdminCurriculumServiceTest {
  private final AdminAuthService auth = mock(AdminAuthService.class);
  private final AdminCurriculumRepository repo = mock(AdminCurriculumRepository.class);
  private final AdminCurriculumService service =
      new AdminCurriculumService(auth, repo, new ObjectMapper());
  private final MockHttpSession session = new MockHttpSession();

  private void mockActiveAdmin(long adminId) {
    when(auth.mfaUser(session)).thenReturn(adminId);
    when(repo.activeAdmin(adminId)).thenReturn(true);
  }

  private Map<String, Object> topicRow(long id, long gradeId, long subjectId, String code, String name) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("grade_id", gradeId);
    row.put("grade_name", "Lớp " + gradeId);
    row.put("subject_id", subjectId);
    row.put("subject_code", "MATH");
    row.put("subject_name", "Toán");
    row.put("code", code);
    row.put("name", name);
    row.put("description", "Mô tả");
    row.put("order_index", 1);
    row.put("status", "PUBLISHED");
    return row;
  }

  private Map<String, Object> lessonRow(long id, long topicId, long gradeId, long subjectId, String status) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("topic_id", topicId);
    row.put("grade_id", gradeId);
    row.put("subject_id", subjectId);
    row.put("topic_code", "T1");
    row.put("topic_name", "Chủ đề 1");
    row.put("code", "L1_01");
    row.put("title", "Bài 1");
    row.put("description", null);
    row.put("order_index", 1);
    row.put("status", status);
    row.put("version", 1);
    return row;
  }

  @Test
  void blocksUnauthenticatedOverviewRequest() {
    when(auth.mfaUser(session)).thenThrow(new AuthenticationRequiredException());
    assertThrows(AuthenticationRequiredException.class, () -> service.overview(session));
    verifyNoInteractions(repo);
  }

  @Test
  void createsTopicEnsuresGradeSubjectAndAudits() {
    mockActiveAdmin(1L);
    when(repo.gradeExists(1L)).thenReturn(true);
    when(repo.findSubject(1L)).thenReturn(Map.of("id", 1L, "code", "MATH"));
    when(repo.topicCodeExists("G1_SHAPES")).thenReturn(false);
    when(repo.createTopic(1L, 1L, "G1_SHAPES", "Hình khối", "Nhận biết hình", 3, "PUBLISHED"))
        .thenReturn(12L);
    when(repo.findTopic(12L)).thenReturn(topicRow(12L, 1L, 1L, "G1_SHAPES", "Hình khối"));

    var created =
        service.createTopic(
            session,
            new CreateTopicRequest(
                1L, 1L, " g1_shapes ", " Hình khối ", " Nhận biết hình ", 3, "published"));

    assertEquals("G1_SHAPES", created.code());
    assertEquals("Hình khối", created.name());
    verify(repo).ensureGradeSubject(1L, 1L);
    verify(repo).audit(eq(1L), eq("ADMIN_TOPIC_CREATED"), any());
  }

  @Test
  void rejectsNegativeOrderIndexAndOutOfScopeSkill() {
    mockActiveAdmin(1L);
    when(repo.gradeExists(1L)).thenReturn(true);
    when(repo.findSubject(1L)).thenReturn(Map.of("id", 1L, "code", "MATH"));
    when(repo.topicCodeExists("G1_NEG")).thenReturn(false);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.createTopic(
                session,
                new CreateTopicRequest(1L, 1L, "G1_NEG", "Âm", null, -1, "DRAFT")));

    when(repo.findLesson(5L)).thenReturn(lessonRow(5L, 2L, 1L, 1L, "DRAFT"));
    when(repo.findTopic(2L)).thenReturn(topicRow(2L, 1L, 1L, "T1", "Chủ đề 1"));
    when(repo.countExistingSkillsInScope(List.of(999L), 1L, 1L)).thenReturn(0);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateLesson(
                session,
                5L,
                new UpdateLessonRequest(
                    2L,
                    "Bài 1",
                    null,
                    1,
                    "PUBLISHED",
                    List.of(new LessonSkillInput(999L, "PRIMARY")))));
  }

  @Test
  void rejectsSelfAndTransitivePrerequisiteCycles() {
    mockActiveAdmin(1L);
    when(repo.findSkill(10L))
        .thenReturn(Map.of("id", 10L, "code", "NUM-01", "grade_id", 1L, "subject_id", 1L));
    when(repo.countExistingSkills(List.of(10L))).thenReturn(1);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateSkill(
                session,
                10L,
                new UpdateSkillRequest(
                    "Đếm 1-10", null, null, null, "APPROVED", List.of(), List.of(10L))));

    when(repo.countExistingSkills(List.of(20L))).thenReturn(1);
    when(repo.listSkillPrerequisites())
        .thenReturn(List.of(Map.of("skill_id", 20L, "prerequisite_skill_id", 10L)));

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateSkill(
                session,
                10L,
                new UpdateSkillRequest(
                    "Đếm 1-10", null, null, null, "APPROVED", List.of(), List.of(20L))));
    verify(repo, never()).replaceSkillPrerequisites(anyLong(), any());
  }

  @Test
  void blocksRemovingLockedLessonSkillAndMovingLessonWithHistory() {
    mockActiveAdmin(1L);
    when(repo.findLesson(5L)).thenReturn(lessonRow(5L, 2L, 1L, 1L, "PUBLISHED"));
    when(repo.findTopic(2L)).thenReturn(topicRow(2L, 1L, 1L, "T1", "Chủ đề 1"));
    when(repo.countExistingSkillsInScope(List.of(102L), 1L, 1L)).thenReturn(1);
    when(repo.lockedLessonSkillIds(5L)).thenReturn(List.of(101L));

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateLesson(
                session,
                5L,
                new UpdateLessonRequest(
                    2L,
                    "Bài 1",
                    null,
                    1,
                    "PUBLISHED",
                    List.of(new LessonSkillInput(102L, "PRIMARY")))));
    verify(repo, never()).replaceLessonSkills(anyLong(), any());

    when(repo.findTopic(3L)).thenReturn(topicRow(3L, 1L, 1L, "T2", "Chủ đề 2"));
    when(repo.lessonHasHistoricalData(5L)).thenReturn(true);
    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateLesson(
                session, 5L, new UpdateLessonRequest(3L, "Bài 1", null, 1, "PUBLISHED", null)));
  }

  @Test
  void blocksUnlinkingReferencedGradeFromSubject() {
    mockActiveAdmin(1L);
    when(repo.findSubject(1L)).thenReturn(Map.of("id", 1L, "code", "MATH", "status", "ACTIVE"));
    when(repo.listGradeSubjects()).thenReturn(List.of(Map.of("grade_id", 1L, "subject_id", 1L)));
    when(repo.gradeSubjectReferenceCount(1L, 1L)).thenReturn(4L);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateSubject(
                session, 1L, new UpdateSubjectRequest("Toán", null, "ACTIVE", List.of())));
    verify(repo, never()).deleteGradeSubject(anyLong(), anyLong());
  }
}
