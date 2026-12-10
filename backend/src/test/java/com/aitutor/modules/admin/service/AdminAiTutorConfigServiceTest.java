package com.aitutor.modules.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.EmergencyDisableRequest;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.RestoreDefaultsRequest;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.UpdateAiTutorConfigRequest;
import com.aitutor.modules.admin.repository.AdminAiTutorConfigRepository;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AdminAiTutorConfigServiceTest {
  private final AdminAuthService auth = mock(AdminAuthService.class);
  private final AdminAiTutorConfigRepository repo = mock(AdminAiTutorConfigRepository.class);
  private final AdminAiTutorConfigService service =
      new AdminAiTutorConfigService(auth, repo, new ObjectMapper());
  private final MockHttpSession session = new MockHttpSession();

  private void mockActiveAdmin(long adminId) {
    when(auth.mfaUser(session)).thenReturn(adminId);
    when(repo.activeAdmin(adminId)).thenReturn(true);
  }

  private Map<String, Object> configRow(
      long id, int version, boolean enabled, String disableMode, boolean activeEmergency) {
    var row = new HashMap<String, Object>();
    row.put("id", id);
    row.put("version_number", version);
    row.put("enabled", enabled);
    row.put("disable_mode", disableMode);
    row.put("grade_ids_json", "[1]");
    row.put("topic_ids_json", "[]");
    row.put("skill_codes_json", "[\"NUM-01\"]");
    row.put("max_support_level", 3);
    row.put("strategies_json", "[\"GUIDING_QUESTION\",\"FOCUSED_HINT\"]");
    row.put("max_turns_per_attempt", 6);
    row.put("max_student_message_chars", 300);
    row.put("timeout_ms", 8000);
    row.put("allow_approved_hint_fallback", true);
    row.put("change_summary", "Test version");
    row.put("updated_by", 1L);
    row.put("updated_by_email", "admin@catemy.local");
    row.put("created_at", null);
    row.put("is_active", true);
    row.put("active_emergency_disabled", activeEmergency);
    return row;
  }

  @Test
  void blocksRequestsWithoutAdminMfa() {
    when(auth.mfaUser(session)).thenThrow(new AuthenticationRequiredException());
    assertThrows(AuthenticationRequiredException.class, () -> service.getCurrent(session));
    verifyNoInteractions(repo);
  }

  @Test
  void returnsCurrentConfigAndImmutableMandatoryGuardrails() {
    mockActiveAdmin(1L);
    when(repo.findActiveVersion()).thenReturn(configRow(10L, 1, false, "NORMAL_DISABLE", false));
    when(repo.listGrades()).thenReturn(List.of(Map.of("id", 1L, "grade_number", 1, "name", "Lớp 1")));
    when(repo.listTopics()).thenReturn(List.of());
    when(repo.listSkills()).thenReturn(List.of());

    var response = service.getCurrent(session);
    assertEquals(1, response.activeConfig().versionNumber());
    assertFalse(response.activeConfig().enabled());
    assertFalse(response.emergencyDisabled());
    assertTrue(
        response.mandatoryGuardrails().stream().anyMatch(g -> "PRACTICE_ONLY".equals(g.code())));
    assertTrue(
        response.mandatoryGuardrails().stream()
            .anyMatch(g -> "ANSWER_KEY_ISOLATED".equals(g.code())));
  }

  @Test
  void createsNewVersionOnValidUpdateAndAudits() {
    mockActiveAdmin(1L);
    when(repo.findActivePointer(true)).thenReturn(Map.of("active_version_number", 1));
    when(repo.countExistingGrades(List.of(1L))).thenReturn(1);
    when(repo.countExistingSkillsByCodes(List.of("NUM-01"))).thenReturn(1);
    when(repo.insertConfigVersion(
            eq(2),
            eq(true),
            eq("NONE"),
            anyString(),
            anyString(),
            anyString(),
            eq(2),
            anyString(),
            eq(5),
            eq(250),
            eq(7000),
            eq(true),
            anyString(),
            eq(1L)))
        .thenReturn(20L);
    when(repo.findVersionByNumber(2)).thenReturn(configRow(20L, 2, true, "NONE", false));

    var updated =
        service.update(
            session,
            new UpdateAiTutorConfigRequest(
                1,
                true,
                List.of(1L),
                List.of(),
                List.of("num-01"),
                2,
                List.of("GUIDING_QUESTION", "FOCUSED_HINT"),
                5,
                250,
                7000,
                true,
                "Bật AI cho NUM-01"));

    assertEquals(2, updated.versionNumber());
    assertTrue(updated.enabled());
    verify(repo).updateActivePointer(20L, false, 1L);
    verify(repo).audit(eq(1L), eq("ADMIN_AI_TUTOR_CONFIG_UPDATED"), anyString());
  }

  @Test
  void rejectsStaleExpectedVersionAndInvalidStrategy() {
    mockActiveAdmin(1L);
    when(repo.findActivePointer(true)).thenReturn(Map.of("active_version_number", 3));

    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.update(
                session,
                new UpdateAiTutorConfigRequest(
                    1,
                    true,
                    List.of(1L),
                    List.of(),
                    List.of("NUM-01"),
                    3,
                    List.of("GUIDING_QUESTION"),
                    6,
                    300,
                    8000,
                    true,
                    null)));

    when(repo.countExistingGrades(List.of(1L))).thenReturn(1);
    when(repo.countExistingSkillsByCodes(List.of("NUM-01"))).thenReturn(1);
    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.update(
                session,
                new UpdateAiTutorConfigRequest(
                    3,
                    true,
                    List.of(1L),
                    List.of(),
                    List.of("NUM-01"),
                    3,
                    List.of("DIRECT_ANSWER_BYPASS"),
                    6,
                    300,
                    8000,
                    true,
                    null)));

    verify(repo, never())
        .insertConfigVersion(
            anyInt(),
            anyBoolean(),
            anyString(),
            anyString(),
            anyString(),
            anyString(),
            anyInt(),
            anyString(),
            anyInt(),
            anyInt(),
            anyInt(),
            anyBoolean(),
            anyString(),
            anyLong());
  }

  @Test
  void emergencyDisableSetsFlagAndCreatesEmergencyVersion() {
    mockActiveAdmin(1L);
    when(repo.findActivePointer(true)).thenReturn(Map.of("active_version_number", 2));
    when(repo.findActiveVersion()).thenReturn(configRow(20L, 2, true, "NONE", false));
    when(repo.insertConfigVersion(
            eq(3),
            eq(false),
            eq("EMERGENCY_DISABLE"),
            anyString(),
            anyString(),
            anyString(),
            eq(3),
            anyString(),
            eq(6),
            eq(300),
            eq(8000),
            eq(true),
            eq("Phát hiện phản hồi sai lệch"),
            eq(1L)))
        .thenReturn(30L);
    when(repo.findVersionByNumber(3))
        .thenReturn(configRow(30L, 3, false, "EMERGENCY_DISABLE", true));

    var disabled =
        service.emergencyDisable(
            session, new EmergencyDisableRequest(2, "Phát hiện phản hồi sai lệch"));

    assertEquals(3, disabled.versionNumber());
    assertFalse(disabled.enabled());
    assertEquals("EMERGENCY_DISABLE", disabled.disableMode());
    assertTrue(disabled.emergencyDisabled());
    verify(repo).updateActivePointer(30L, true, 1L);
    verify(repo).audit(eq(1L), eq("ADMIN_AI_TUTOR_EMERGENCY_DISABLED"), anyString());
  }

  @Test
  void restoreDefaultsCreatesDisabledSafeVersionAndClearsEmergency() {
    mockActiveAdmin(1L);
    when(repo.findActivePointer(true)).thenReturn(Map.of("active_version_number", 3));
    when(repo.findGradeOneIds()).thenReturn(List.of(1L));
    when(repo.insertConfigVersion(
            eq(4),
            eq(false),
            eq("NORMAL_DISABLE"),
            eq("[1]"),
            eq("[]"),
            eq("[\"NUM-01\"]"),
            eq(3),
            anyString(),
            eq(6),
            eq(300),
            eq(8000),
            eq(true),
            anyString(),
            eq(1L)))
        .thenReturn(40L);
    when(repo.findVersionByNumber(4))
        .thenReturn(configRow(40L, 4, false, "NORMAL_DISABLE", false));

    var restored = service.restoreDefaults(session, new RestoreDefaultsRequest(3, "Reset an toàn"));
    assertEquals(4, restored.versionNumber());
    assertFalse(restored.enabled());
    assertFalse(restored.emergencyDisabled());
    verify(repo).updateActivePointer(40L, false, 1L);
    verify(repo).audit(eq(1L), eq("ADMIN_AI_TUTOR_CONFIG_RESTORED"), anyString());
  }
}
