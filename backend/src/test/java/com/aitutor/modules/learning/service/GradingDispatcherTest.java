package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class GradingDispatcherTest {
  private final GradingDispatcher grader = new GradingDispatcher(new Num01Grader(), new Num01Evidence());
  private final ObjectMapper json = new ObjectMapper();
  private GradingDispatcher.Result grade(Map<String,Object> q, Map<String,Object> k, String a) throws Exception { return grader.grade(q, k, json.readTree(a)); }
  private void invalid(Map<String,Object> q, Map<String,Object> k, String a) { assertThrows(IllegalArgumentException.class, () -> grade(q,k,a)); }

  @Test void num03RejectsOutOfRangeRecognitionWithoutGradingItWrong() throws Exception {
    var question = Map.<String,Object>of("type", "WRITE_NUMBER", "skillId", "skill-num-03");
    var key = Map.<String,Object>of("value", 10);
    assertTrue(grade(question, key, "{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"10\"}").correct());
    assertFalse(grade(question, key, "{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"9\"}").correct());
    invalid(question, key, "{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"11\"}");
  }

  @Test void legacyTypesPreserveGradingAndEvidence() throws Exception {
    var choice = Map.<String,Object>of("type","MULTIPLE_CHOICE","options",List.of(Map.of("id","a"),Map.of("id","b")));
    assertTrue(grade(choice,Map.of("optionId","a"),"{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"a\"}").correct());
    assertFalse(grade(choice,Map.of("optionId","a"),"{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"b\"}").correct());
    invalid(choice,Map.of("optionId","a"),"{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"x\"}");
    var objects=List.of(Map.of("id","a"),Map.of("id","b"));
    var tap=Map.<String,Object>of("type","TAP_TO_COUNT","objects",objects,"options",List.of(Map.of("id","2","label","2")));
    var result=grade(tap,Map.of("optionId","2"),"{\"type\":\"TAP_TO_COUNT\",\"objectIds\":[\"a\"],\"optionId\":\"2\"}");
    assertFalse(result.correct()); assertTrue(result.directInteraction()); assertTrue(result.errorCodes().contains("OBJECT_SELECTION_INCOMPLETE"));
    assertTrue(grade(tap,Map.of("optionId","2"),"{\"type\":\"TAP_TO_COUNT\",\"objectIds\":[\"a\",\"b\"],\"optionId\":\"2\"}").correct());
    invalid(tap,Map.of("optionId","2"),"{\"type\":\"TAP_TO_COUNT\",\"objectIds\":[\"a\",\"a\"],\"optionId\":\"2\"}");
    var drag=Map.<String,Object>of("type","DRAG_DROP","objects",objects,"targetCount",1);
    assertTrue(grade(drag,Map.of("count",1),"{\"type\":\"DRAG_DROP\",\"itemIds\":[\"a\"]}").correct());
    assertFalse(grade(drag,Map.of("count",1),"{\"type\":\"DRAG_DROP\",\"itemIds\":[]}").correct());
    invalid(drag,Map.of("count",1),"{\"type\":\"DRAG_DROP\",\"itemIds\":[\"x\"]}");
  }

  @Test void fillAndPlaceValueValidateBoundaries() throws Exception {
    var fill=Map.<String,Object>of("type","FILL_BLANK"); var key=Map.<String,Object>of("value",100);
    assertTrue(grade(fill,key,"{\"type\":\"FILL_BLANK\",\"value\":100}").correct());
    assertFalse(grade(fill,key,"{\"type\":\"FILL_BLANK\",\"value\":99}").correct());
    invalid(fill,key,"{\"type\":\"FILL_BLANK\",\"value\":101}"); invalid(fill,key,"{\"type\":\"FILL_BLANK\"}");
    var place=Map.<String,Object>of("type","PLACE_VALUE"); var pk=Map.<String,Object>of("tens",10,"units",0);
    assertTrue(grade(place,pk,"{\"type\":\"PLACE_VALUE\",\"tens\":10,\"units\":0}").correct());
    assertFalse(grade(place,pk,"{\"type\":\"PLACE_VALUE\",\"tens\":9,\"units\":9}").correct());
    invalid(place,pk,"{\"type\":\"PLACE_VALUE\",\"tens\":10,\"units\":1}");
  }

  @Test void matchingRequiresPrivateMappingAndValidOneToOneIds() throws Exception {
    var q=Map.<String,Object>of("type","MATCHING","leftCards",List.of(Map.of("id","l1"),Map.of("id","l2")),"rightCards",List.of(Map.of("id","r1"),Map.of("id","r2")));
    var k=Map.<String,Object>of("pairs",List.of(Map.of("leftId","l1","rightId","r2"),Map.of("leftId","l2","rightId","r1")));
    assertTrue(grade(q,k,"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l1\",\"rightId\":\"r2\"},{\"leftId\":\"l2\",\"rightId\":\"r1\"}]}").correct());
    assertFalse(grade(q,k,"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l1\",\"rightId\":\"r1\"},{\"leftId\":\"l2\",\"rightId\":\"r2\"}]}").correct());
    invalid(q,k,"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l1\",\"rightId\":\"r1\"},{\"leftId\":\"l2\",\"rightId\":\"r1\"}]}");
    invalid(q,k,"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l1\",\"rightId\":\"x\"}]}");
    invalid(q,Map.of(),"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l1\",\"rightId\":\"r1\"},{\"leftId\":\"l2\",\"rightId\":\"r2\"}]}");
  }

  @Test void matchingGradesPublicCardFieldsWithoutExposingPairs() throws Exception {
    var question=Map.<String,Object>of("type","MATCHING", "matchingLeftCards",List.of(Map.of("id","left-a"),Map.of("id","left-b")),
        "matchingRightCards",List.of(Map.of("id","right-a"),Map.of("id","right-b")));
    var key=Map.<String,Object>of("pairs",List.of(Map.of("leftId","left-a","rightId","right-b"),Map.of("leftId","left-b","rightId","right-a")));
    assertTrue(grade(question,key,"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"left-a\",\"rightId\":\"right-b\"},{\"leftId\":\"left-b\",\"rightId\":\"right-a\"}]}").correct());
    assertFalse(grade(question,key,"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"left-a\",\"rightId\":\"right-a\"},{\"leftId\":\"left-b\",\"rightId\":\"right-b\"}]}").correct());
    invalid(question,key,"{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"left-a\",\"rightId\":\"invalid\"},{\"leftId\":\"left-b\",\"rightId\":\"right-a\"}]}");
  }

  @Test void sortingAndOrderingValidateFinalState() throws Exception {
    var q=Map.<String,Object>of("type","SORTING","objects",List.of(Map.of("id","a"),Map.of("id","b")),"sortingCategories",List.of(Map.of("id","x"),Map.of("id","y")));
    var k=Map.<String,Object>of("categoryByObjectId",Map.of("a","x","b","y"));
    assertTrue(grade(q,k,"{\"type\":\"SORTING\",\"categoryByObjectId\":{\"a\":\"x\",\"b\":\"y\"}}").correct());
    assertFalse(grade(q,k,"{\"type\":\"SORTING\",\"categoryByObjectId\":{\"a\":\"y\",\"b\":\"y\"}}").correct());
    invalid(q,k,"{\"type\":\"SORTING\",\"categoryByObjectId\":{\"a\":\"x\",\"b\":\"z\"}}");
    var order=Map.<String,Object>of("type","ORDERING","orderingNumbers",List.of(3,1,3)); var ok=Map.<String,Object>of("numbers",List.of(1,3,3));
    assertTrue(grade(order,ok,"{\"type\":\"ORDERING\",\"numbers\":[1,3,3]}").correct());
    assertFalse(grade(order,ok,"{\"type\":\"ORDERING\",\"numbers\":[3,1,3]}").correct());
    invalid(order,ok,"{\"type\":\"ORDERING\",\"numbers\":[1,3,4]}");
    invalid(order,Map.of("numbers",List.of(1,2,3)),"{\"type\":\"ORDERING\",\"numbers\":[1,3,3]}");
    var descending=Map.<String,Object>of("type","ORDERING","orderingNumbers",List.of(1,3,2),"orderDirection","DESCENDING");
    assertTrue(grade(descending,Map.of("numbers",List.of(3,2,1)),"{\"type\":\"ORDERING\",\"numbers\":[3,2,1]}").correct());
    invalid(descending,Map.of("numbers",List.of(1,2,3)),"{\"type\":\"ORDERING\",\"numbers\":[3,2,1]}");
  }

  @Test void recognitionFailuresAreNonGradableAndNeverIndependentEvidence() throws Exception {
    var speech=Map.<String,Object>of("type","SPEAK_NUMBER"); var k=Map.<String,Object>of("value",15);
    var ok=grade(speech,k,"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"Mười lăm!\"}");
    assertTrue(ok.correct()); assertEquals(1,ok.score()); assertFalse(ok.directInteraction()); assertEquals("CLIENT_REPORTED_UNVERIFIED",ok.evidence().get("recognition"));
    assertFalse(grade(speech,k,"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"mười bốn\"}").correct());
    var uncertain=assertThrows(GradingDispatcher.GradingException.class, () -> grade(speech,k,"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"một hoặc hai\"}"));
    assertEquals(GradingDispatcher.Failure.UNGRADABLE_RECOGNITION,uncertain.failure());
    var failed=assertThrows(GradingDispatcher.GradingException.class, () -> grade(speech,k,"{\"type\":\"SPEAK_NUMBER\",\"recognitionStatus\":\"ERROR\"}"));
    assertEquals(GradingDispatcher.Failure.RECOGNITION_FAILURE,failed.failure());
    invalid(speech,k,"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"\"}"); invalid(speech,k,"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"21\"}");
    invalid(speech,k,"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"15\",\"audio\":\"raw\"}");
    var write=Map.<String,Object>of("type","WRITE_NUMBER"); var wk=Map.<String,Object>of("value",100);
    assertTrue(grade(write,wk,"{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"100\"}").correct());
    assertFalse(grade(write,wk,"{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"99\"}").correct());
    invalid(write,wk,"{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"101\"}");
    invalid(write,wk,"{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"100\",\"image\":\"raw\"}");
  }

  @Test void unsupportedTypesAndUntrustedTypeAreRejected() throws Exception {
    invalid(Map.of("type","OPS_ACTIVITY"),Map.of(),"{\"type\":\"OPS_ACTIVITY\"}");
    invalid(Map.of("type","FILL_BLANK"),Map.of("value",1),"{\"type\":\"ORDERING\",\"value\":1}");
    var e=assertThrows(GradingDispatcher.GradingException.class, () -> grade(Map.of("type","FILL_BLANK"),Map.of(),"{\"type\":\"FILL_BLANK\",\"value\":1}"));
    assertEquals(GradingDispatcher.Failure.UNSUPPORTED_CONFIGURATION,e.failure());
  }

  @Test void numericChoicesAndRecognizedNumbersProduceOnlyObservedWrongAnswerCodes() throws Exception {
    var numericChoice = Map.<String,Object>of("type","MULTIPLE_CHOICE","options",List.of(
        Map.of("id","a","label","12"),Map.of("id","b","label","13"),Map.of("id","c","label","17")));
    var key = Map.<String,Object>of("optionId","a");
    var offByOne = grade(numericChoice,key,"{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"b\"}");
    assertFalse(offByOne.correct()); assertEquals(0,offByOne.score());
    assertEquals(List.of("OFF_BY_ONE"),offByOne.errorCodes());
    assertEquals(List.of("NUMBER_CHOICE_WRONG"),grade(numericChoice,key,
        "{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"c\"}").errorCodes());
    assertTrue(grade(numericChoice,key,"{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"a\"}").errorCodes().isEmpty());
    var textChoice = Map.<String,Object>of("type","MULTIPLE_CHOICE","options",List.of(
        Map.of("id","a","label","mười hai"),Map.of("id","b","label","mười ba")));
    assertTrue(grade(textChoice,key,"{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"b\"}").errorCodes().isEmpty());

    var speech = Map.<String,Object>of("type","SPEAK_NUMBER");
    var speechOff = grade(speech,Map.of("value",15),"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"14\"}");
    assertEquals(List.of("OFF_BY_ONE"),speechOff.errorCodes());
    assertEquals(new java.math.BigDecimal("0.500"),speechOff.errorConfidence());
    assertEquals(List.of("SPOKEN_NUMBER_MISMATCH"),grade(speech,Map.of("value",15),
        "{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"12\"}").errorCodes());
    assertTrue(grade(speech,Map.of("value",15),"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"15\"}").errorCodes().isEmpty());
    invalid(speech,Map.of("value",15),"{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"không rõ\"}");

    var writing = Map.<String,Object>of("type","WRITE_NUMBER","skillId","skill-num-13");
    var reversed = grade(writing,Map.of("value",12),"{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"21\"}");
    assertEquals(List.of("DIGITS_REVERSED"),reversed.errorCodes());
    assertEquals(new java.math.BigDecimal("0.500"),reversed.errorConfidence());
    assertEquals(List.of("OFF_BY_ONE"),grade(writing,Map.of("value",12),
        "{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"11\"}").errorCodes());
    assertEquals(List.of("WRITTEN_NUMBER_MISMATCH"),grade(writing,Map.of("value",12),
        "{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"8\"}").errorCodes());
    assertTrue(grade(writing,Map.of("value",12),"{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"12\"}").errorCodes().isEmpty());
    assertEquals(java.math.BigDecimal.ONE,offByOne.errorConfidence());
  }

  @Test void operationsGradeFinalStateAndRejectInvalidIds() throws Exception {
    var cells="[null,null,null,null,null,null,null,null,null,null]";
    var q=Map.<String,Object>of("type","OPS_ACTIVITY","operations",Map.of("mode","ADD_OBJECTS","left",3,"right",2,"operator","+"));
    var key=Map.<String,Object>of("value",5);
    assertTrue(grade(q,key,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-1\",\"item-2\"],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":5}").correct());
    assertFalse(grade(q,key,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-1\"],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":5}").correct());
    invalid(q,key,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-1\",\"item-1\"],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":5}");
    invalid(q,key,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-3\"],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":5}");
    var frame=Map.<String,Object>of("type","OPS_ACTIVITY","operations",Map.of("mode","TEN_FRAME","left",3,"right",2,"operator","+"));
    assertTrue(grade(frame,key,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[],\"cells\":[\"A\",\"A\",\"A\",\"B\",\"B\",null,null,null,null,null],\"position\":3,\"jumps\":0,\"value\":5}").correct());
    assertFalse(grade(frame,key,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[],\"cells\":[\"A\",\"A\",\"B\",\"B\",\"B\",null,null,null,null,null],\"position\":3,\"jumps\":0,\"value\":5}").correct());
    var choice=Map.<String,Object>of("type","OPS_ACTIVITY","operations",Map.of("mode","CHOICE","left",3,"right",2,"operator","+"),"options",List.of(Map.of("id","opaque-a"),Map.of("id","opaque-b")));
    var choiceKey=Map.<String,Object>of("value",5,"optionId","opaque-b");
    assertTrue(grade(choice,choiceKey,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":1}").correct());
    assertFalse(grade(choice,choiceKey,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":0}").correct());
    var line=Map.<String,Object>of("type","OPS_ACTIVITY","operations",Map.of("mode","NUMBER_LINE","left",6,"right",2,"operator","-"));
    var lineKey=Map.<String,Object>of("value",4);
    assertTrue(grade(line,lineKey,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[],\"cells\":"+cells+",\"position\":4,\"jumps\":2,\"value\":4}").correct());
    assertFalse(grade(line,lineKey,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[],\"cells\":"+cells+",\"position\":4,\"jumps\":1,\"value\":4}").correct());
    var remove=Map.<String,Object>of("type","OPS_ACTIVITY","operations",Map.of("mode","REMOVE_OBJECTS","left",6,"right",2,"operator","-"));
    assertTrue(grade(remove,lineKey,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-5\",\"item-6\"],\"cells\":"+cells+",\"position\":6,\"jumps\":0,\"value\":4}").correct());
    invalid(remove,lineKey,"{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-7\"],\"cells\":"+cells+",\"position\":6,\"jumps\":0,\"value\":4}");
  }

  @Test void reportsObservableErrorsForNewQuestionFormsWithoutChangingScores() throws Exception {
    var fill=Map.<String,Object>of("type","FILL_BLANK");
    assertEquals(List.of("OFF_BY_ONE"), grade(fill,Map.of("value",5),"{\"type\":\"FILL_BLANK\",\"value\":4}").errorCodes());
    assertEquals(List.of("FILL_VALUE_MISMATCH"), grade(fill,Map.of("value",5),"{\"type\":\"FILL_BLANK\",\"value\":2}").errorCodes());
    var order=Map.<String,Object>of("type","ORDERING","orderingNumbers",List.of(3,1,2));
    assertEquals(List.of("ORDER_WRONG_POSITION"), grade(order,Map.of("numbers",List.of(1,2,3)),
        "{\"type\":\"ORDERING\",\"numbers\":[2,1,3]}").errorCodes());
    var place=Map.<String,Object>of("type","PLACE_VALUE");
    assertEquals(List.of("PLACE_VALUE_SWAPPED"), grade(place,Map.of("tens",2,"units",5),
        "{\"type\":\"PLACE_VALUE\",\"tens\":5,\"units\":2}").errorCodes());
    assertEquals(List.of("PLACE_VALUE_MISMATCH"), grade(place,Map.of("tens",2,"units",5),
        "{\"type\":\"PLACE_VALUE\",\"tens\":2,\"units\":4}").errorCodes());
    var matching=Map.<String,Object>of("type","MATCHING","leftCards",List.of(Map.of("id","l1"),Map.of("id","l2")),
        "rightCards",List.of(Map.of("id","r1"),Map.of("id","r2")));
    var matchingKey=Map.<String,Object>of("pairs",List.of(Map.of("leftId","l1","rightId","r1"),Map.of("leftId","l2","rightId","r2")));
    assertEquals(List.of("MATCHING_PAIR_MISMATCH"), grade(matching,matchingKey,
        "{\"type\":\"MATCHING\",\"pairs\":[{\"leftId\":\"l1\",\"rightId\":\"r2\"},{\"leftId\":\"l2\",\"rightId\":\"r1\"}]}").errorCodes());
    var sorting=Map.<String,Object>of("type","SORTING","objects",List.of(Map.of("id","a"),Map.of("id","b")),
        "sortingCategories",List.of(Map.of("id","x"),Map.of("id","y")));
    assertEquals(List.of("SORTING_CATEGORY_MISMATCH"), grade(sorting,Map.of("categoryByObjectId",Map.of("a","x","b","y")),
        "{\"type\":\"SORTING\",\"categoryByObjectId\":{\"a\":\"y\",\"b\":\"y\"}}").errorCodes());

    var cells="[null,null,null,null,null,null,null,null,null,null]";
    var operations=Map.<String,Object>of("type","OPS_ACTIVITY","operations",Map.of("mode","ADD_OBJECTS","left",3,"right",2,"operator","+"));
    var operationKey=Map.<String,Object>of("value",5);
    assertEquals(List.of("OPERATION_RESULT_WRONG"), grade(operations,operationKey,
        "{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-1\",\"item-2\"],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":4}").errorCodes());
    assertEquals(List.of("OPERATION_MODEL_MISMATCH"), grade(operations,operationKey,
        "{\"type\":\"OPS_ACTIVITY\",\"selectedIds\":[\"item-1\"],\"cells\":"+cells+",\"position\":3,\"jumps\":0,\"value\":5}").errorCodes());
    var correct=grade(fill,Map.of("value",5),"{\"type\":\"FILL_BLANK\",\"value\":5}");
    assertTrue(correct.correct()); assertEquals(1,correct.score()); assertTrue(correct.errorCodes().isEmpty());
    var wrong=grade(fill,Map.of("value",5),"{\"type\":\"FILL_BLANK\",\"value\":4}");
    assertFalse(wrong.correct()); assertEquals(0,wrong.score());
  }
}
