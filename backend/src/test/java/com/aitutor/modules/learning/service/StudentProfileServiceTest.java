package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.aitutor.modules.learning.repository.StudentProfileRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class StudentProfileServiceTest {
  private final StudentProfileRepository repo=mock(StudentProfileRepository.class);
  private final StudentProfileService service=new StudentProfileService(repo,new ObjectMapper());
  @Test void rejectsCrossStudentDetailsAndBoundsHistory() {
    when(repo.practice(2,10)).thenReturn(List.of());
    assertThrows(ResponseStatusException.class,() -> service.practice(2,10));
    assertThrows(ResponseStatusException.class,() -> service.assessment(2,10));
    assertThrows(IllegalArgumentException.class,() -> service.history(1,"ALL",501));
    assertThrows(IllegalArgumentException.class,() -> service.history(1,"INVALID",0));
    verify(repo,never()).history(anyLong(),anyString(),anyInt(),anyInt());
  }
  @Test void legacyAssessmentDoesNotInventMasteryAndSnapshotUsesStoredCounts() {
    var legacy=Map.<String,Object>of("title","Kiểm tra","lesson_title","Bài học","skill_name","Kỹ năng","correct_count",3,"total_count",5);
    when(repo.assessment(1,10)).thenReturn(List.of(legacy));
    var item=service.assessment(1,10);
    assertFalse(item.snapshotAvailable()); assertNull(item.recordedMastery()); assertEquals(3,item.correctCount());
    var snapshot=new java.util.HashMap<>(legacy); snapshot.put("snapshot_id",10L); snapshot.put("mastery_level","MASTERED"); snapshot.put("snapshot_correct",4); snapshot.put("valid_count",5);
    when(repo.assessment(1,11)).thenReturn(List.of(snapshot));
    var saved=service.assessment(1,11); assertTrue(saved.snapshotAvailable()); assertEquals(4,saved.correctCount()); assertEquals("MASTERED",saved.recordedMastery());
  }
  @Test void practiceShowsSubmittedMatchingLabelsWithoutPrivateKey() {
    var row=Map.<String,Object>of("title","Nối thẻ","hint_count",0,"is_correct",true,
        "question","{\"matchingLeftCards\":[{\"id\":\"l\",\"label\":\"Ba\"}],\"matchingRightCards\":[{\"id\":\"r\",\"label\":\"3\"}]}",
        "answer","{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l\",\"rightId\":\"r\"}]}");
    when(repo.practice(1,10)).thenReturn(List.of(row));
    assertEquals("Ba ↔ 3",service.practice(1,10).answerText());
  }
}
