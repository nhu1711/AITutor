package com.aitutor.modules.parent.service;

import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.aitutor.modules.parent.repository.ParentRepository;
import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpSession;

class ParentLinkServiceTest {
  private final ParentRepository repo = Mockito.mock(ParentRepository.class);
  private final ParentLinkService service = new ParentLinkService(repo);

  @Test
  void issuesOneTimeCodeButPersistsOnlyItsHash() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 15L);
    when(repo.activeStudent(15L)).thenReturn(true);
    when(repo.createLinkCode(eq(15L), anyString(), any(Instant.class)))
        .thenReturn(Instant.now().plusSeconds(900));

    var issued = service.issueCode(session);

    assertTrue(issued.code().length() >= 40);
    var storedHash = ArgumentCaptor.forClass(String.class);
    verify(repo).createLinkCode(eq(15L), storedHash.capture(), any(Instant.class));
    assertNotEquals(issued.code(), storedHash.getValue());
    assertTrue(storedHash.getValue().matches("[a-f0-9]{64}"));
  }

  @Test
  void rejectsMalformedCodeBeforeDatabaseLookup() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 22L);
    when(repo.activeParent(22L)).thenReturn(true);

    org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class,
        () -> service.redeemCode(session, "short"));
    Mockito.verify(repo, Mockito.never()).redeemLinkCode(anyLong(), anyString());
  }

  @Test
  void onlyAnActiveParentCanRedeemAStudentCode() {
    var session = new MockHttpSession();
    session.setAttribute("userId", 15L);
    when(repo.activeParent(15L)).thenReturn(false);
    org.junit.jupiter.api.Assertions.assertThrows(AccountAccessDeniedException.class,
        () -> service.redeemCode(session, "a".repeat(43)));
    Mockito.verify(repo, Mockito.never()).redeemLinkCode(anyLong(), anyString());
  }
}
