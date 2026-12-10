package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.mockito.Mockito;

class CurriculumLearningServiceTest {
  private final LearningRepository repo = Mockito.mock(LearningRepository.class);
  private final CurriculumLearningService service = new CurriculumLearningService(repo);

  @Test
  void studentIdentityComesFromTheServerSession() {
    assertThrows(AuthenticationRequiredException.class, () -> service.student(new MockHttpSession()));
    var session = new MockHttpSession();
    session.setAttribute("userId", 42L);
    when(repo.rows(eq(Sql.STUDENT_ACCESS), eq(42L))).thenReturn(List.of(Map.of("role", "TEACHER", "status", "ACTIVE")));
    assertThrows(AccountAccessDeniedException.class, () -> service.student(session));
    when(repo.rows(eq(Sql.STUDENT_ACCESS), eq(42L))).thenReturn(List.of(Map.of("role", "STUDENT", "status", "ACTIVE")));
    assertEquals(42L, service.student(session));
  }

  @Test
  void num01LessonKeepsItsPublicIdentityAndSkill() {
    when(repo.rows(Sql.LESSON_BY_CODES, "L-NUM-COUNT", "NUM-01")).thenReturn(List.of(Map.of(
        "title", "Đếm đối tượng trong phạm vi 10", "description", "Cùng đếm",
        "skill_name", "Đếm đối tượng trong phạm vi 10", "observable_indicator", "Đếm",
        "outcome_description", "Đếm số")));
    var lesson = service.lesson("lesson-num-count");
    assertEquals("L-NUM-COUNT", lesson.get("code"));
    assertEquals("topic-num10", lesson.get("topicId"));
    var skills = (List<Map<String, Object>>) lesson.get("skills");
    var skill = (Map<String, Object>) skills.get(0).get("skill");
    assertEquals("skill-num-01", skill.get("id"));
    assertEquals("NUM-01", skill.get("code"));
    assertThrows(IllegalArgumentException.class, () -> service.lesson("lesson-num-02"));
  }

  @Test
  void practiceResponseContainsQuestionAndVersionButNotAnswerKey() {
    when(repo.rows(Sql.LESSON_BY_CODES, "L-NUM-COUNT", "NUM-01")).thenReturn(List.of(Map.of(
        "title", "Đếm", "description", "", "skill_name", "Đếm",
        "observable_indicator", "", "outcome_description", "")));
    when(repo.exercises(Sql.PRACTICE_EXERCISE_CLAUSE, "L-NUM-COUNT")).thenReturn(List.of(Map.of(
        "question", "question-json", "answer", "secret-key")));
    when(repo.object("question-json")).thenReturn(Map.of(
        "id", "exercise-n01-01", "versionId", "exercise-n01-01-v1"));
    var exercise = service.practiceExercises("lesson-num-count").get(0);
    assertEquals("exercise-n01-01-v1", exercise.get("versionId"));
    assertFalse(exercise.containsKey("answer"));
    assertFalse(exercise.containsKey("answer_key"));
  }

  @Test void num02LessonAndMaterialKeepTheirIdentity() {
    when(repo.rows(Sql.LESSON_BY_CODES, "LESSON-NUM-READ", "NUM-02")).thenReturn(List.of(Map.of(
        "title", "Đọc số từ 0 đến 10", "description", "Nhìn số và đọc thành tiếng.",
        "skill_name", "Đọc số từ 0 đến 10", "observable_indicator", "Đọc số", "outcome_description", "Đọc số")));
    when(repo.rows(Sql.MATERIAL_COMPONENTS_BY_CODES, "LESSON-NUM-READ", "MAT-NUM-READ"))
        .thenReturn(List.of(Map.of("title", "Đọc số từ 0 đến 10", "component_type", "TEXT", "content", "content")));
    when(repo.object("content")).thenReturn(Map.of("text", "Nhìn số và đọc thành tiếng."));
    assertEquals("lesson-num-read", service.lesson("lesson-num-read").get("id"));
    assertEquals("material-lesson-num-read", service.material("lesson-num-read").get("id"));
  }

  @Test
  @SuppressWarnings("unchecked")
  void approvedAdminMaterialsExposeVideoImageAudioAndTextForAnyLesson() {
    when(repo.rows(Sql.LESSON_BY_CODES, "L-NUM-COUNT", "NUM-01")).thenReturn(List.of(Map.of(
        "title", "Đếm đối tượng trong phạm vi 10", "description", "Cùng đếm",
        "skill_name", "Đếm đối tượng trong phạm vi 10", "observable_indicator", "Đếm",
        "outcome_description", "Đếm số")));
    when(repo.rows(Sql.APPROVED_LESSON_MATERIALS, "L-NUM-COUNT")).thenReturn(List.of(
        Map.of(
            "title", "Video đếm số từ 1 đến 10",
            "component_type", "VIDEO",
            "content", "{\"text\":\"Xem video minh họa\"}",
            "storage_url", "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "mime_type", "video/mp4"),
        Map.of(
            "title", "Tranh minh họa",
            "component_type", "IMAGE",
            "content", "{\"text\":\"5 quả táo\"}",
            "storage_url", "https://cdn.example.com/apples.png",
            "alt_text", "Năm quả táo đỏ"),
        Map.of(
            "title", "Âm thanh đọc mẫu",
            "component_type", "AUDIO",
            "content", "{}",
            "storage_url", "/audio/count-1-10.mp3",
            "transcript", "Một, hai, ba")));
    when(repo.object("{\"text\":\"Xem video minh họa\"}")).thenReturn(Map.of("text", "Xem video minh họa"));
    when(repo.object("{\"text\":\"5 quả táo\"}")).thenReturn(Map.of("text", "5 quả táo"));
    when(repo.object("{}")).thenReturn(Map.of());

    var result = service.material("lesson-num-count");
    var video = (Map<String, Object>) result.get("video");
    assertEquals("YOUTUBE", video.get("kind"));
    assertEquals("dQw4w9WgXcQ", video.get("videoId"));

    var components = (List<Map<String, Object>>) result.get("components");
    assertEquals(3, components.size());
    assertEquals("VIDEO", components.get(0).get("type"));
    assertEquals("dQw4w9WgXcQ", components.get(0).get("youtubeId"));
    assertEquals("IMAGE", components.get(1).get("type"));
    assertEquals("https://cdn.example.com/apples.png", components.get(1).get("url"));
    assertEquals("Năm quả táo đỏ", components.get(1).get("altText"));
    assertEquals("AUDIO", components.get(2).get("type"));
    assertEquals("/audio/count-1-10.mp3", components.get(2).get("url"));
    assertEquals("Một, hai, ba", components.get(2).get("transcript"));

    assertEquals(null, CurriculumLearningService.safeMediaUrl("javascript:alert(1)"));
    assertEquals(null, CurriculumLearningService.extractYouTubeId("https://evil.example/watch?v=dQw4w9WgXcQ"));
  }
}
