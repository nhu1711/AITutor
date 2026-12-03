package com.aitutor.modules.learning.service;

import com.aitutor.modules.learning.repository.StudentProfileRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("database")
public class StudentProfileService {
  public record Activity(String kind,long id,String lessonTitle,String title,String completedAt,Boolean correct,Integer correctCount,Integer totalCount) {}
  public record Account(String username,String fullName,String gradeName,String classroom) {}
  public record Page<T>(List<T> items,boolean hasMore) {}
  public record PracticeDetail(String title,String instruction,String answerText,Boolean correct,int hintCount,String completedAt) {}
  public record AssessmentDetail(String title,String lessonTitle,String skillName,String completedAt,Integer correctCount,Integer totalCount,String recordedMastery,boolean snapshotAvailable) {}
  public record Skill(String topicCode,String topicName,String lessonCode,String lessonTitle,String skillCode,String skillName,String recordedMastery,String lastAssessedAt,long practiceCount,boolean inProgress,Integer latestCorrect,Integer latestTotal,String latestCompletedAt,boolean snapshotAvailable,boolean hasSnapshotHistory) {}
  public record HistoryItem(String completedAt,Integer correctCount,Integer totalCount,String recordedMastery,boolean snapshotAvailable) {}
  private final StudentProfileRepository repo;
  private final ObjectMapper json;
  public StudentProfileService(StudentProfileRepository repo,ObjectMapper json) { this.repo=repo; this.json=json; }
  private String str(Object value) { return value==null ? null : String.valueOf(value); }
  private Integer number(Object value) { return value instanceof Number n ? n.intValue() : null; }
  private int offset(int page) { if(page<0 || page>500) throw new IllegalArgumentException("Trang không hợp lệ."); return page*20; }
  private <T> Page<T> page(List<T> values) { return new Page<>(values.subList(0,Math.min(values.size(),20)),values.size()>20); }

  public Account account(long student) {
    var rows=repo.account(student); if(rows.size()!=1) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    var r=rows.get(0); return new Account(str(r.get("username")),str(r.get("full_name")),str(r.get("grade_name")),str(r.get("classroom")));
  }

  public Page<Activity> history(long student,String type,int page) {
    if(!List.of("ALL","PRACTICE","ASSESSMENT").contains(type)) throw new IllegalArgumentException("Loại hoạt động không hợp lệ.");
    return page(repo.history(student,type,21,offset(page)).stream().map(r -> new Activity(str(r.get("kind")),((Number)r.get("id")).longValue(),str(r.get("lesson_title")),str(r.get("title")),str(r.get("completed_at")),(Boolean)r.get("is_correct"),number(r.get("correct_count")),number(r.get("total_count")))).toList());
  }
  public PracticeDetail practice(long student,long id) {
    var rows=repo.practice(student,id); if(rows.size()!=1) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    var r=rows.get(0); String answerText="Chưa có câu trả lời";
    try { if(r.get("answer")!=null) answerText=describeAnswer(json.readTree(str(r.get("answer"))),json.readTree(str(r.get("question")))); } catch(Exception e) { throw new IllegalStateException("Dữ liệu bài làm không khả dụng."); }
    return new PracticeDetail(str(r.get("title")),str(r.get("instruction")),answerText,(Boolean)r.get("is_correct"),((Number)r.get("hint_count")).intValue(),str(r.get("submitted_at")));
  }
  private String describeAnswer(JsonNode a,JsonNode q) {
    String type=a.path("type").asText();
    if(List.of("MULTIPLE_CHOICE","TAP_TO_COUNT").contains(type)) {
      String id=a.path("optionId").asText(); for(JsonNode option:q.path("options")) if(id.equals(option.path("id").asText())) return option.path("label").asText();
      return "Đã chọn một đáp án";
    }
    if("OPS_ACTIVITY".equals(type)) {
      if("CHOICE".equals(q.path("operations").path("mode").asText()) && a.path("value").canConvertToInt()) {
        int index=a.path("value").asInt(); if(index>=0 && index<q.path("options").size()) return q.path("options").get(index).path("label").asText();
      }
      String result=a.path("value").isNumber() ? "Kết quả: "+a.path("value").asText() : "Đã hoàn thành thao tác";
      String mode=q.path("operations").path("mode").asText();
      if(List.of("ADD_OBJECTS","REMOVE_OBJECTS","GROUP_SPLIT").contains(mode)) result+="; đã chuyển "+a.path("selectedIds").size()+" đồ vật";
      if("TEN_FRAME".equals(mode)) { int first=0,second=0; for(JsonNode cell:a.path("cells")) { if("A".equals(cell.asText())) first++; if("B".equals(cell.asText())) second++; } result+="; nhóm đầu "+first+", nhóm thêm "+second; }
      if("NUMBER_LINE".equals(mode)) result+="; nhảy "+a.path("jumps").asText()+" bước đến "+a.path("position").asText();
      return result;
    }
    if("SPEAK_NUMBER".equals(type)) return a.path("transcript").asText("Chưa có câu trả lời");
    if("WRITE_NUMBER".equals(type)) return a.path("recognizedValue").asText("Chưa có câu trả lời");
    if("FILL_BLANK".equals(type)) return a.path("value").asText("Chưa có câu trả lời");
    if("PLACE_VALUE".equals(type)) return a.path("tens").asText()+" chục và "+a.path("units").asText()+" đơn vị";
    if("ORDERING".equals(type)) { var numbers=new java.util.ArrayList<String>(); a.path("numbers").forEach(n -> numbers.add(n.asText())); return String.join(", ",numbers); }
    if("MATCHING".equals(type)) {
      var pairs=new java.util.ArrayList<String>();
      for(JsonNode pair:a.path("pairs")) {
        String left=cardLabel(q.path("matchingLeftCards"),pair.path("leftId").asText());
        String right=cardLabel(q.path("matchingRightCards"),pair.path("rightId").asText());
        if(left!=null && right!=null) pairs.add(left+" ↔ "+right);
      }
      return pairs.isEmpty() ? "Đã nối "+a.path("pairs").size()+" cặp thẻ" : String.join("; ",pairs);
    }
    if("SORTING".equals(type)) {
      var assignments=new java.util.ArrayList<String>();
      a.path("categoryByObjectId").fields().forEachRemaining(entry -> {
        String object=cardLabel(q.path("objects"),entry.getKey()), category=cardLabel(q.path("sortingCategories"),entry.getValue().asText());
        if(object!=null && category!=null) assignments.add(object+": "+category);
      });
      return assignments.isEmpty() ? "Đã phân loại "+a.path("categoryByObjectId").size()+" thẻ" : String.join("; ",assignments);
    }
    if("DRAG_DROP".equals(type)) return "Đã chuyển "+a.path("itemIds").size()+" đồ vật";
    return "Đã hoàn thành bài tập";
  }
  private String cardLabel(JsonNode cards,String id) {
    for(JsonNode card:cards) if(id.equals(card.path("id").asText())) {
      String label=card.path("label").asText(); return label.isBlank() ? card.path("symbol").asText() : label;
    }
    return null;
  }
  public AssessmentDetail assessment(long student,long id) {
    var rows=repo.assessment(student,id); if(rows.size()!=1) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    var r=rows.get(0); boolean snapshot=r.get("snapshot_id")!=null;
    return new AssessmentDetail(str(r.get("title")),str(r.get("lesson_title")),str(r.get("skill_name")),str(r.get("completed_at")),number(r.get(snapshot ? "snapshot_correct" : "correct_count")),number(r.get(snapshot ? "valid_count" : "total_count")),snapshot ? str(r.get("mastery_level")) : null,snapshot);
  }
  public List<Skill> skills(long student) {
    return repo.skills(student).stream().map(r -> new Skill(str(r.get("topic_code")),str(r.get("topic_name")),str(r.get("lesson_code")),str(r.get("lesson_title")),str(r.get("skill_code")),str(r.get("skill_name")),str(r.get("mastery_level")),str(r.get("last_assessed_at")),((Number)r.get("practice_count")).longValue(),Boolean.TRUE.equals(r.get("in_progress")),number(r.get("latest_correct")),number(r.get("latest_total")),str(r.get("latest_completed_at")),r.get("snapshot_id")!=null,Boolean.TRUE.equals(r.get("has_snapshot_history")))).toList();
  }
  public Page<HistoryItem> skillHistory(long student,String skill,int page) {
    if(skill==null || skills(student).stream().noneMatch(s -> s.skillCode().equals(skill))) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    return page(repo.skillHistory(student,skill,21,offset(page)).stream().map(r -> {
      boolean snapshot=r.get("snapshot_id")!=null;
      return new HistoryItem(str(r.get("completed_at")),number(r.get(snapshot ? "snapshot_correct" : "correct_count")),number(r.get(snapshot ? "valid_count" : "total_count")),snapshot ? str(r.get("mastery_level")) : null,snapshot);
    }).toList());
  }
}
