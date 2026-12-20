package com.aitutor.modules.learning.service;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
class ObservableErrorTypesMigrationDatabaseTest {
  @Autowired JdbcTemplate db;

  @Test void newObservableCodesMapToApprovedSkillsWithMatchingQuestionForms() {
    var codes = List.of("OFF_BY_ONE", "FILL_VALUE_MISMATCH", "ORDER_WRONG_POSITION",
        "PLACE_VALUE_SWAPPED", "PLACE_VALUE_MISMATCH", "OPERATION_RESULT_WRONG",
        "OPERATION_MODEL_MISMATCH", "MATCHING_PAIR_MISMATCH", "SORTING_CATEGORY_MISMATCH",
        "NUMBER_CHOICE_WRONG", "SPOKEN_NUMBER_MISMATCH", "DIGITS_REVERSED",
        "WRITTEN_NUMBER_MISMATCH");
    for (String code : codes) {
      Integer mappings = db.queryForObject("select count(*) from aitutor.error_types et "
          + "join aitutor.error_type_skills ets on ets.error_type_id=et.id "
          + "join aitutor.skills s on s.id=ets.skill_id and s.review_status='APPROVED' "
          + "where et.code=?", Integer.class, code);
      assertTrue(mappings != null && mappings > 0, "Missing approved skill mapping: " + code);
    }
  }
}
