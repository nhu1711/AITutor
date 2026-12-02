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
}
