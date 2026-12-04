package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.aitutor.modules.admin.dto.AdminMaterialDtos.ComponentInput;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.CreateMaterialRequest;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.LessonOrderInput;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.UpdateMaterialRequest;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.UpdateMaterialStatusRequest;
import com.aitutor.modules.admin.repository.AdminMaterialRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AdminMaterialServiceTest {
  private final AdminAuthService auth = mock(AdminAuthService.class);
  private final AdminMaterialRepository repo = mock(AdminMaterialRepository.class);
  private final AdminMaterialService service =
      new AdminMaterialService(auth, repo, new ObjectMapper());
  private final MockHttpSession session = new MockHttpSession();

  private void mockActiveAdmin(long adminId) {
    when(auth.mfaUser(session)).thenReturn(adminId);
    when(repo.activeAdmin(adminId)).thenReturn(true);
  }

  private Map<String, Object> materialRow(long id, String code, String status, int version) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("code", code);
    row.put("title", "Bài giảng mẫu");
    row.put("material_type", "TEXT");
    row.put("description", "Mô tả");
    row.put("origin", "EDITORIAL");
    row.put("status", status);
    row.put("version", version);
    row.put("created_at", null);
    return row;
  }

  @Test
  void blocksRequestsWithoutMfaSession() {
    when(auth.mfaUser(session)).thenThrow(new AuthenticationRequiredException());
    assertThrows(AuthenticationRequiredException.class, () -> service.list(session));
    verifyNoInteractions(repo);
  }

  @Test
  void createsMaterialWithOrderedTextMediaAndLessonOrders() {
    mockActiveAdmin(1L);
    when(repo.codeExists("MAT_DEMO_01")).thenReturn(false);
    when(repo.countExistingLessons(List.of(10L))).thenReturn(1);
    when(repo.countExistingSkills(List.of(20L))).thenReturn(1);
    when(repo.createMaterial("MAT_DEMO_01", "Bài giảng số 1", "MULTIMEDIA", "Mô tả", "DRAFT"))
        .thenReturn(99L);
    when(repo.createMediaResource("/images/shape.png", "image/png", "Hình vuông", null, null, null))
        .thenReturn(500L);
    when(repo.findMaterial(99L, false)).thenReturn(materialRow(99L, "MAT_DEMO_01", "DRAFT", 1));
    when(repo.listComponentsForMaterial(99L)).thenReturn(List.of());
    when(repo.listLessonLinks()).thenReturn(List.of());
    when(repo.listSkillLinks()).thenReturn(List.of());
    when(repo.historicalReferenceCount(99L)).thenReturn(0L);

    var created =
        service.create(
            session,
            new CreateMaterialRequest(
                " mat_demo_01 ",
                " Bài giảng số 1 ",
                "MULTIMEDIA",
                " Mô tả ",
                "DRAFT",
                List.of(
                    new ComponentInput("TEXT", "Đếm từ 1 đến 5", null, null, null, null, null, null),
                    new ComponentInput(
                        "IMAGE",
                        null,
                        "/images/shape.png",
                        "image/png",
                        "Hình vuông",
                        null,
                        null,
                        null)),
                null,
                List.of(new LessonOrderInput(10L, 2)),
                List.of(20L)));

    assertEquals("MAT_DEMO_01", created.code());
    verify(repo).insertComponent(eq(99L), eq("TEXT"), eq(1), any(), eq(null));
    verify(repo).insertComponent(eq(99L), eq("IMAGE"), eq(2), any(), eq(500L));
    verify(repo).replaceLessons(99L, Map.of(10L, 2));
    verify(repo).replaceSkills(99L, List.of(20L));
    verify(repo).audit(eq(1L), eq("ADMIN_MATERIAL_CREATED"), any());
  }

  @Test
  void rejectsUnsafeMediaUrlMissingMediaUrlAndInvalidMimeType() {
    mockActiveAdmin(1L);
    when(repo.codeExists("MAT_BAD_01")).thenReturn(false);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.create(
                session,
                new CreateMaterialRequest(
                    "MAT_BAD_01",
                    "Tiêu đề",
                    "IMAGE",
                    null,
                    "DRAFT",
                    List.of(
                        new ComponentInput(
                            "IMAGE", null, "javascript:alert(1)", null, null, null, null, null)),
                    List.of(),
                    null,
                    List.of())));

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.create(
                session,
                new CreateMaterialRequest(
                    "MAT_BAD_01",
                    "Tiêu đề",
                    "IMAGE",
                    null,
                    "DRAFT",
                    List.of(new ComponentInput("IMAGE", null, null, null, null, null, null, null)),
                    List.of(),
                    null,
                    List.of())));

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.create(
                session,
                new CreateMaterialRequest(
                    "MAT_BAD_01",
                    "Tiêu đề",
                    "IMAGE",
                    null,
                    "DRAFT",
                    List.of(
                        new ComponentInput(
                            "IMAGE", null, "/images/ok.png", "invalid-mime", null, null, null, null)),
                    List.of(),
                    null,
                    List.of())));

    verify(repo, never()).insertComponent(anyLong(), any(), anyInt(), any(), any());
  }

  @Test
  void bumpsVersionOnUnreferencedApprovedEditAndBlocksOverwriteWhenReferenced() {
    mockActiveAdmin(1L);
    when(repo.findMaterial(5L, true)).thenReturn(materialRow(5L, "MAT_OK", "APPROVED", 1));
    when(repo.findMaterial(5L, false)).thenReturn(materialRow(5L, "MAT_OK", "APPROVED", 2));
    when(repo.historicalReferenceCount(5L)).thenReturn(0L);
    when(repo.listComponentsForMaterial(5L)).thenReturn(List.of());
    when(repo.listLessonLinks()).thenReturn(List.of());
    when(repo.listSkillLinks()).thenReturn(List.of());

    var updated =
        service.update(
            session,
            5L,
            new UpdateMaterialRequest(
                "Bài giảng cập nhật",
                "TEXT",
                "Ghi chú",
                "APPROVED",
                List.of(new ComponentInput("TEXT", "Nội dung mới", null, null, null, null, null, null)),
                List.of(),
                null,
                List.of()));

    assertEquals(2, updated.version());
    verify(repo).updateMaterial(5L, "Bài giảng cập nhật", "TEXT", "Ghi chú", "APPROVED", true);

    when(repo.findMaterial(6L, true)).thenReturn(materialRow(6L, "MAT_ASSIGNED", "APPROVED", 1));
    when(repo.historicalReferenceCount(6L)).thenReturn(3L);

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.update(
                session,
                6L,
                new UpdateMaterialRequest(
                    "Sửa nội dung",
                    "TEXT",
                    null,
                    "APPROVED",
                    List.of(new ComponentInput("TEXT", "Ghi đè", null, null, null, null, null, null)),
                    null,
                    null,
                    null)));

    assertThrows(
        IllegalArgumentException.class,
        () -> service.updateStatus(session, 6L, new UpdateMaterialStatusRequest("DRAFT")));
  }
}
