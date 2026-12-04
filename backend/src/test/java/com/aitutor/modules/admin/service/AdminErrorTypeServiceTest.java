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

import com.aitutor.modules.admin.dto.AdminErrorDtos.CreateErrorTypeRequest;
import com.aitutor.modules.admin.dto.AdminErrorDtos.UpdateErrorTypeSkillsRequest;
import com.aitutor.modules.admin.repository.AdminErrorTypeRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AdminErrorTypeServiceTest {
  private final AdminAuthService auth = mock(AdminAuthService.class);
  private final AdminErrorTypeRepository repo = mock(AdminErrorTypeRepository.class);
  private final AdminErrorTypeService service =
      new AdminErrorTypeService(auth, repo, new ObjectMapper());
  private final MockHttpSession session = new MockHttpSession();

  private void mockActiveAdmin(long adminId) {
    when(auth.mfaUser(session)).thenReturn(adminId);
    when(repo.activeAdmin(adminId)).thenReturn(true);
  }

  private Map<String, Object> errorRow(long id, String code, String name, long evidenceCount) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("code", code);
    row.put("name", name);
    row.put("description", "Mô tả lỗi");
    row.put("evidence_count", evidenceCount);
    return row;
  }

  @Test
  void blocksRequestsWithoutMfaSession() {
    when(auth.mfaUser(session)).thenThrow(new AuthenticationRequiredException());
    assertThrows(AuthenticationRequiredException.class, () -> service.list(session));
    verifyNoInteractions(repo);
  }

  @Test
  void createsErrorTypeWithNormalizedCodeAndSkillMappings() {
    mockActiveAdmin(1L);
    when(repo.codeExists("COUNTING_SKIP")).thenReturn(false);
    when(repo.countExistingSkills(List.of(10L, 11L))).thenReturn(2);
    when(repo.create("COUNTING_SKIP", "Đếm sót đồ vật", "Bỏ qua 1 đồ vật")).thenReturn(50L);
    when(repo.findById(50L, false))
        .thenReturn(errorRow(50L, "COUNTING_SKIP", "Đếm sót đồ vật", 0L));
    when(repo.listMappingsForErrorType(50L))
        .thenReturn(
            List.of(
                Map.of(
                    "error_type_id", 50L,
                    "skill_id", 10L,
                    "skill_code", "NUM-01",
                    "skill_name", "Đếm đối tượng trong phạm vi 10",
                    "topic_name", "Các số từ 0 đến 10")));

    var created =
        service.create(
            session,
            new CreateErrorTypeRequest(
                " counting_skip ", " Đếm sót đồ vật ", " Bỏ qua 1 đồ vật ", List.of(10L, 11L, 10L)));

    assertEquals("COUNTING_SKIP", created.code());
    assertEquals(1, created.skills().size());
    verify(repo).replaceSkills(50L, List.of(10L, 11L));
    verify(repo).audit(eq(1L), eq("ADMIN_ERROR_TYPE_CREATED"), any());
  }

  @Test
  void rejectsInvalidOrDuplicateCodes() {
    mockActiveAdmin(1L);
    assertThrows(
        IllegalArgumentException.class,
        () -> service.create(session, new CreateErrorTypeRequest("bad code!", "Tên", null, null)));

    when(repo.codeExists("EXISTING_CODE")).thenReturn(true);
    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.create(
                session, new CreateErrorTypeRequest("EXISTING_CODE", "Tên", null, null)));
  }

  @Test
  void blocksDeletionWhenEvidenceExistsAndAllowsWhenUnused() {
    mockActiveAdmin(1L);
    when(repo.findById(7L, true)).thenReturn(errorRow(7L, "OLD_ERR", "Lỗi cũ", 3L));
    when(repo.evidenceCount(7L)).thenReturn(3L);
    assertThrows(IllegalArgumentException.class, () -> service.delete(session, 7L));
    verify(repo, never()).delete(anyLong());

    when(repo.findById(8L, true)).thenReturn(errorRow(8L, "UNUSED_ERR", "Lỗi mới", 0L));
    when(repo.evidenceCount(8L)).thenReturn(0L);
    service.delete(session, 8L);
    verify(repo).delete(8L);
    verify(repo).audit(eq(1L), eq("ADMIN_ERROR_TYPE_DELETED"), any());
  }

  @Test
  void rejectsUnknownSkillIdsWhenUpdatingMappings() {
    mockActiveAdmin(1L);
    when(repo.findById(7L, true)).thenReturn(errorRow(7L, "OLD_ERR", "Lỗi cũ", 0L));
    when(repo.countExistingSkills(List.of(999L))).thenReturn(0);
    assertThrows(
        IllegalArgumentException.class,
        () -> service.replaceSkills(session, 7L, new UpdateErrorTypeSkillsRequest(List.of(999L))));
    verify(repo, never()).replaceSkills(anyLong(), any());
  }
}
