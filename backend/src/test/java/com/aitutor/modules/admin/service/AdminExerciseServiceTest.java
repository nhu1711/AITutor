package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.aitutor.modules.admin.dto.AdminExerciseDtos.CloneExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CreateDraftVersionRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CreateExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.HintInput;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.UpdateDraftExerciseRequest;
import com.aitutor.modules.admin.repository.AdminExerciseRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AdminExerciseServiceTest {
  private final AdminAuthService auth = mock(AdminAuthService.class);
  private final AdminExerciseRepository repo = mock(AdminExerciseRepository.class);
  private final AdminExerciseValidator validator = new AdminExerciseValidator();
  private final AdminExerciseService service =
      new AdminExerciseService(auth, repo, validator, new ObjectMapper());
  private final MockHttpSession session = new MockHttpSession();

  private void mockActiveAdmin(long adminId) {
    when(auth.mfaUser(session)).thenReturn(adminId);
    when(repo.activeAdmin(adminId)).thenReturn(true);
  }

  private Map<String, Object> exerciseRow(
      long id, String code, String exerciseType, String status) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("code", code);
    row.put("title", "Bài tập mẫu");
    row.put("exercise_type", exerciseType);
    row.put("difficulty", "EASY");
    row.put("status", status);
    row.put("origin", "EDITORIAL");
    row.put("instruction_audio_text", "Đọc đề bài");
    row.put("created_at", null);
    return row;
  }

  private Map<String, Object> versionRow(
      long id,
      long exerciseId,
      int versionNumber,
      String questionJson,
      String answerJson,
      boolean published,
      long attempts) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("exercise_id", exerciseId);
    row.put("version_number", versionNumber);
    row.put("question_json", questionJson);
    row.put("answer_json", answerJson);
    row.put("grading_json", "{\"mode\":\"EXACT\"}");
    row.put("created_at", null);
    row.put("published", published);
    row.put("current_publication", published);
    row.put("published_at", null);
    row.put("attempt_count", attempts);
    row.put("set_count", 0L);
    return row;
  }

  @Test
  void blocksRequestsWithoutMfaSession() {
    when(auth.mfaUser(session)).thenThrow(new AuthenticationRequiredException());
    assertThrows(AuthenticationRequiredException.class, () -> service.list(session));
    verifyNoInteractions(repo);
  }

  @Test
  void referencesExposesPublisherBlockedReasonInReadOnlyMode() {
    mockActiveAdmin(1L);
    when(repo.listAllSkills()).thenReturn(List.of());
    when(repo.listAllLessons()).thenReturn(List.of());

    var refs = service.references(session);
    assertFalse(refs.publisherWorkflowAvailable());
    assertTrue(refs.publisherBlockedReason().contains("V11"));
    assertTrue(refs.authorableTypes().contains("MULTIPLE_CHOICE"));
    assertTrue(refs.authorableTypes().contains("PLACE_VALUE"));
  }

  @Test
  void createsDraftExerciseMapsPlaceValueAndAuditsWithoutLeakingAnswerKey() {
    mockActiveAdmin(1L);
    when(repo.codeExists("EX_PV_01")).thenReturn(false);
    when(repo.countExistingSkills(List.of(10L))).thenReturn(1);
    when(repo.countExistingLessons(List.of(20L))).thenReturn(1);
    when(repo.createDraftExercise("EX_PV_01", "Tách số 24", "GROUP_SPLIT", "MEDIUM", "Tách số"))
        .thenReturn(101L);
    when(repo.createExerciseVersion(eq(101L), eq(1), anyString(), anyString(), anyString()))
        .thenReturn(1001L);
    when(repo.findExercise(101L, false))
        .thenReturn(exerciseRow(101L, "EX_PV_01", "GROUP_SPLIT", "DRAFT"));
    when(repo.listVersionsForExercise(101L))
        .thenReturn(
            List.of(
                versionRow(
                    1001L,
                    101L,
                    1,
                    "{\"type\":\"PLACE_VALUE\",\"instruction\":\"Tách 24\",\"placeValueMode\":\"BUILD\"}",
                    "{\"tens\":2,\"units\":4}",
                    false,
                    0L)));
    when(repo.listHintsForExercise(101L)).thenReturn(List.of());
    when(repo.listSkillLinks()).thenReturn(List.of());
    when(repo.listLessonLinks()).thenReturn(List.of());

    var created =
        service.create(
            session,
            new CreateExerciseRequest(
                " ex_pv_01 ",
                " Tách số 24 ",
                "PLACE_VALUE",
                "MEDIUM",
                " Tách số ",
                Map.of("instruction", "Tách 24 thành chục và đơn vị", "placeValueMode", "BUILD"),
                Map.of("tens", 2, "units", 4),
                List.of(new HintInput(1, "TEXT", "Đếm số bó chục trước")),
                List.of(10L),
                List.of(20L)));

    assertEquals("EX_PV_01", created.code());
    assertEquals("PLACE_VALUE", created.interactionType());
    assertFalse(created.lockedForInPlaceEdit());
    verify(repo).replaceHints(eq(1001L), any());
    verify(repo).replaceSkills(101L, List.of(10L));
    verify(repo).replaceLessons(101L, List.of(20L));
    verify(repo)
        .audit(
            eq(1L),
            eq("ADMIN_EXERCISE_CREATED"),
            argThat(meta -> !meta.contains("tens") && !meta.contains("units")));
  }

  @Test
  void rejectsQuestionDataLeakingAnswerKeyFields() {
    mockActiveAdmin(1L);
    when(repo.codeExists("EX_LEAK_01")).thenReturn(false);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.create(
                session,
                new CreateExerciseRequest(
                    "EX_LEAK_01",
                    "Đề bị lộ đáp án",
                    "FILL_BLANK",
                    "EASY",
                    null,
                    Map.of("instruction", "Điền số", "correctAnswer", 5),
                    Map.of("value", 5),
                    List.of(),
                    List.of(),
                    List.of())));

    verify(repo, never()).createDraftExercise(any(), any(), any(), any(), any());
  }

  @Test
  void blocksInPlaceEditAndNewVersionOnApprovedExerciseAndAllowsCloningToDraft() {
    mockActiveAdmin(1L);
    when(repo.findExercise(7L, true))
        .thenReturn(exerciseRow(7L, "EX-N01-01", "MULTIPLE_CHOICE", "APPROVED"));
    when(repo.findExercise(7L, false))
        .thenReturn(exerciseRow(7L, "EX-N01-01", "MULTIPLE_CHOICE", "APPROVED"));
    var v1 =
        versionRow(
            70L,
            7L,
            1,
            "{\"type\":\"MULTIPLE_CHOICE\",\"instruction\":\"Chọn 5\",\"options\":[{\"id\":\"a\",\"label\":\"4\"},{\"id\":\"b\",\"label\":\"5\"}]}",
            "{\"optionId\":\"b\"}",
            true,
            12L);
    when(repo.listVersionsForExercise(7L)).thenReturn(List.of(v1));
    when(repo.listHintsForExercise(7L)).thenReturn(List.of());

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateDraft(
                session,
                7L,
                new UpdateDraftExerciseRequest("Sửa", "EASY", null, null, null, null, null, null)));

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.createDraftVersion(
                session,
                7L,
                new CreateDraftVersionRequest(
                    Map.of("instruction", "Mới"), Map.of("optionId", "b"), List.of())));

    when(repo.codeExists("EX_CLONE_01")).thenReturn(false);
    when(repo.createDraftExercise(
            "EX_CLONE_01", "Bài tập mẫu (Bản sao)", "MULTIPLE_CHOICE", "EASY", "Đọc đề bài"))
        .thenReturn(88L);
    when(repo.createExerciseVersion(eq(88L), eq(1), anyString(), anyString(), anyString()))
        .thenReturn(880L);
    when(repo.findExercise(88L, false))
        .thenReturn(exerciseRow(88L, "EX_CLONE_01", "MULTIPLE_CHOICE", "DRAFT"));
    when(repo.listVersionsForExercise(88L))
        .thenReturn(
            List.of(
                versionRow(
                    880L,
                    88L,
                    1,
                    "{\"type\":\"MULTIPLE_CHOICE\",\"instruction\":\"Chọn 5\"}",
                    "{\"optionId\":\"b\"}",
                    false,
                    0L)));
    when(repo.listHintsForExercise(88L)).thenReturn(List.of());
    when(repo.listSkillLinks()).thenReturn(List.of());
    when(repo.listLessonLinks()).thenReturn(List.of());

    var cloned = service.cloneToDraft(session, 7L, new CloneExerciseRequest("ex_clone_01", null));
    assertEquals("EX_CLONE_01", cloned.code());
    assertEquals("DRAFT", cloned.status());
    verify(repo).audit(eq(1L), eq("ADMIN_EXERCISE_CLONED"), anyString());
  }

  @Test
  void createsSecondDraftVersionAndValidatesVersion() {
    mockActiveAdmin(1L);
    when(repo.findExercise(12L, true))
        .thenReturn(exerciseRow(12L, "EX_ORD_01", "ORDERING", "DRAFT"));
    when(repo.findExercise(12L, false))
        .thenReturn(exerciseRow(12L, "EX_ORD_01", "ORDERING", "DRAFT"));
    var v1 =
        versionRow(
            120L,
            12L,
            1,
            "{\"type\":\"ORDERING\",\"instruction\":\"Xếp tăng dần\",\"orderingNumbers\":[5,2,8],\"orderDirection\":\"ASCENDING\"}",
            "{\"numbers\":[2,5,8]}",
            false,
            0L);
    when(repo.listVersionsForExercise(12L)).thenReturn(List.of(v1));
    when(repo.listHintsForExercise(12L)).thenReturn(List.of());
    when(repo.nextVersionNumber(12L)).thenReturn(2);
    when(repo.createExerciseVersion(eq(12L), eq(2), anyString(), anyString(), anyString()))
        .thenReturn(121L);
    when(repo.listSkillLinks()).thenReturn(List.of());
    when(repo.listLessonLinks()).thenReturn(List.of());

    service.createDraftVersion(
        session,
        12L,
        new CreateDraftVersionRequest(
            Map.of(
                "instruction",
                "Xếp giảm dần",
                "orderingNumbers",
                List.of(3, 9, 1),
                "orderDirection",
                "DESCENDING"),
            Map.of("numbers", List.of(9, 3, 1)),
            List.of()));

    verify(repo).createExerciseVersion(eq(12L), eq(2), anyString(), anyString(), anyString());

    when(repo.findVersion(12L, 120L)).thenReturn(v1);
    var valid = service.validateVersion(session, 12L, 120L);
    assertTrue(valid.valid());
    assertTrue(valid.errors().isEmpty());
  }

  @Test
  void archivesUnreferencedDraftAndBlocksArchivingApprovedExercise() {
    mockActiveAdmin(1L);
    when(repo.findExercise(30L, true))
        .thenReturn(exerciseRow(30L, "EX_DRAFT_30", "FILL_BLANK", "DRAFT"));
    when(repo.findExercise(30L, false))
        .thenReturn(exerciseRow(30L, "EX_DRAFT_30", "FILL_BLANK", "ARCHIVED"));
    when(repo.listVersionsForExercise(30L)).thenReturn(List.of());
    when(repo.listHintsForExercise(30L)).thenReturn(List.of());
    when(repo.assignmentReferenceCount(30L)).thenReturn(0L);
    when(repo.listSkillLinks()).thenReturn(List.of());
    when(repo.listLessonLinks()).thenReturn(List.of());

    var archived = service.archive(session, 30L);
    assertEquals("ARCHIVED", archived.status());
    verify(repo).archiveExercise(30L);
    verify(repo).audit(eq(1L), eq("ADMIN_EXERCISE_ARCHIVED"), anyString());

    when(repo.findExercise(31L, true))
        .thenReturn(exerciseRow(31L, "EX_APP_31", "FILL_BLANK", "APPROVED"));
    assertThrows(IllegalArgumentException.class, () -> service.archive(session, 31L));
    verify(repo, never()).archiveExercise(31L);
  }
}
