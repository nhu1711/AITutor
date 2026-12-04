package com.aitutor.modules.learning.migration;

import static org.junit.jupiter.api.Assertions.*;

import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import com.aitutor.modules.learning.repository.StudentProfileRepository;
import com.aitutor.modules.learning.service.StudentProfileService;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.GradingDispatcher;
import com.aitutor.modules.learning.service.Num01Evidence;
import com.aitutor.modules.learning.service.Num01Grader;
import com.aitutor.modules.learning.service.Num01MasteryPolicy;
import com.aitutor.modules.learning.service.StudentLearningService;
import com.aitutor.modules.learning.service.MasteryPolicyRegistry;
import com.aitutor.modules.learning.service.Num01VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num02VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num03VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num04VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num05VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num06VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num07VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num08VersionedMasteryPolicy;
import com.aitutor.modules.learning.service.Num09To16MasteryPolicies;
import com.aitutor.modules.learning.service.OpsMasteryPolicies;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Map;
import com.aitutor.modules.admin.repository.AdminAssessmentSetRepository;
import com.aitutor.modules.admin.service.AdminAssessmentSetService;
import com.aitutor.modules.admin.service.AdminAuthService;
import org.springframework.mock.web.MockHttpSession;
import static org.mockito.Mockito.*;

/** Opt-in only. This test creates databases, never drops databases or accesses backend/.env. */
@EnabledIfEnvironmentVariable(named = "AITUTOR_V11_DISPOSABLE_PORT", matches = "[0-9]+")
class VersionedAssessmentMigrationTest {
  private static final String USER = "isolated_admin";
  private static final String PORT = System.getenv("AITUTOR_V11_DISPOSABLE_PORT");
  private static final String DIRECTORY = System.getenv("AITUTOR_V11_DISPOSABLE_DATADIR");

  private String database() throws Exception {
    assertNotNull(DIRECTORY, "Explicit disposable data directory is mandatory");
    Path expected = Path.of(DIRECTORY).toRealPath();
    assertTrue(expected.getParent().getFileName().toString().startsWith("aitutor_v11_disposable_"));
    String base = "jdbc:postgresql://127.0.0.1:" + Integer.parseInt(PORT) + "/";
    String name = "aitutor_v11_test_" + UUID.randomUUID().toString().replace("-", "");
    try (Connection c = DriverManager.getConnection(base + "postgres", USER, ""); Statement s = c.createStatement()) {
      try (ResultSet rs = s.executeQuery("SELECT current_setting('cluster_name'), current_setting('data_directory'), current_user")) {
        assertTrue(rs.next());
        assertEquals("aitutor_v11_disposable", rs.getString(1));
        assertEquals(expected, Path.of(rs.getString(2)).toRealPath());
        assertEquals(USER, rs.getString(3));
      }
      s.execute("CREATE DATABASE " + name);
    }
    return base + name;
  }

  private Flyway flyway(String url, String target) {
    var config = Flyway.configure().dataSource(url, USER, "").schemas("aitutor").defaultSchema("aitutor");
    config.target(MigrationVersion.fromVersion(target == null ? "12" : target));
    return config.load();
  }
  private Connection connect(String url) throws SQLException { return DriverManager.getConnection(url, USER, ""); }
  private void sql(Connection c, String sql) throws SQLException { try (Statement s = c.createStatement()) { s.execute(sql); } }
  private long number(Connection c, String sql) throws SQLException { try (Statement s = c.createStatement(); ResultSet r = s.executeQuery(sql)) { assertTrue(r.next()); return r.getLong(1); } }
  private String text(Connection c, String sql) throws SQLException { try (Statement s = c.createStatement(); ResultSet r = s.executeQuery(sql)) { assertTrue(r.next()); return r.getString(1); } }

  @Test
  void backfillsOnlyMissingSystemAssessmentCodes() throws Exception {
    String url = database();
    flyway(url, "21").migrate();
    try (Connection c = connect(url)) {
      assertEquals(24, number(c, "select count(*) from aitutor.assessments where code is null"));
      flyway(url, "22").migrate();
      assertEquals(24, number(c, "select count(*) from aitutor.assessments where code ~ '^assessment-skill-(num-(0[2-9]|1[0-6])|ops-0[1-9])$'"));
      assertEquals(1, number(c, "select count(*) from aitutor.assessments where code='assessment-num-01-a'"));
      assertEquals(0, number(c, "select count(*) from aitutor.assessments where code is null"));
    }
  }

  @Test
  void studentProfileIsOwnedBoundedAndAssessmentSummaryOnly() throws Exception {
    String url = database();
    flyway(url, "18").migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var jdbc = new JdbcTemplate(ds);
    var json = new ObjectMapper();
    var repo = new LearningRepository(jdbc, json);
    var curriculum = new CurriculumLearningService(repo);
    var grade = new GradingDispatcher(new Num01Grader(), new Num01Evidence());
    var policy = new Num01MasteryPolicy();
    var learning =
        new StudentLearningService(
            repo,
            curriculum,
            grade,
            policy,
            new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(policy))));
    var profiles = new StudentProfileService(new StudentProfileRepository(jdbc), json);
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));

    try (Connection c = connect(url)) {
      sql(
          c,
          "INSERT INTO aitutor.users(username,role) VALUES"
              + " ('profile-student','STUDENT'),('profile-other','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='profile-student'");
      long other = number(c, "SELECT id FROM aitutor.users WHERE username='profile-other'");

      assertEquals("profile-student", profiles.account(student).username());
      assertTrue(profiles.history(other, "ALL", 0).items().isEmpty());
      assertThrows(IllegalArgumentException.class, () -> profiles.history(student, "INVALID", 0));
      assertThrows(IllegalArgumentException.class, () -> profiles.history(student, "ALL", 501));

      var exercises = curriculum.practiceExercises("lesson-num-count");
      String exercise = String.valueOf(exercises.get(0).get("id"));
      var opened = tx.execute(t -> learning.openPractice(student, exercise, "lesson-num-count", false));
      @SuppressWarnings("unchecked")
      var run = (Map<String, Object>) opened.get("run");
      String runId = String.valueOf(run.get("id"));
      var stored = repo.exercise(exercise);
      var q = repo.object(stored.get("question"));
      var key = repo.object(stored.get("answer"));
      tx.execute(
          t ->
              learning.submitPractice(
                  student, runId, correctAnswer(json, json.valueToTree(q), json.valueToTree(key))));

      long attempt = Long.parseLong(runId.substring(8));
      assertTrue(profiles.practice(student, attempt).correct());
      assertThrows(
          org.springframework.web.server.ResponseStatusException.class,
          () -> profiles.practice(other, attempt));
      assertEquals(1, profiles.history(student, "PRACTICE", 0).items().size());
      assertEquals(0, profiles.history(other, "ALL", 0).items().size());

      var session = tx.execute(t -> learning.startSession(student, "assessment-num-01-a"));
      String sessionId = String.valueOf(session.get("id"));
      answerSession(learning, tx, c, student, sessionId);
      tx.execute(t -> learning.complete(student, sessionId));

      long id = Long.parseLong(sessionId.substring(8));
      var result = profiles.assessment(student, id);
      assertTrue(result.snapshotAvailable());
      assertEquals(5, result.correctCount());
      assertThrows(
          org.springframework.web.server.ResponseStatusException.class,
          () -> profiles.assessment(other, id));
      assertFalse(json.writeValueAsString(result).contains("answer"));
      assertEquals(1, profiles.skillHistory(student, "NUM-01", 0).items().size());
      assertEquals(0, profiles.skillHistory(other, "NUM-01", 0).items().size());
      assertThrows(
          org.springframework.web.server.ResponseStatusException.class,
          () -> profiles.skillHistory(student, "OPS-99", 0));
      assertEquals(25, profiles.skills(student).size());

      // Legacy completed session without V12 snapshot: never fabricates mastery or snapshot
      long legacyId =
          number(
              c,
              "INSERT INTO aitutor.assessment_sessions"
                  + "(assessment_id,student_id,lesson_id,skill_id,question_set_version,"
                  + "attempt_number,status,total_count,correct_count,started_at,completed_at) "
                  + "SELECT assessment_id,student_id,lesson_id,skill_id,'legacy-set-a',"
                  + "99,'COMPLETED',5,3,now()-interval '2 day',now()-interval '2 day' "
                  + "FROM aitutor.assessment_sessions WHERE id="
                  + id
                  + " RETURNING id");
      var legacy = profiles.assessment(student, legacyId);
      assertFalse(legacy.snapshotAvailable());
      assertNull(legacy.recordedMastery());
      assertEquals(3, legacy.correctCount());
      assertEquals(5, legacy.totalCount());
      assertThrows(
          org.springframework.web.server.ResponseStatusException.class,
          () -> profiles.assessment(other, legacyId));

      // Second real assessment session with V12 snapshot for multi-point trend & ordering
      var secondSession = tx.execute(t -> learning.startSession(student, "assessment-num-01-a"));
      String secondSessionId = String.valueOf(secondSession.get("id"));
      answerSession(learning, tx, c, student, secondSessionId);
      tx.execute(t -> learning.complete(student, secondSessionId));

      var skillHist = profiles.skillHistory(student, "NUM-01", 0).items();
      assertEquals(3, skillHist.size());
      assertEquals(
          2, skillHist.stream().filter(StudentProfileService.HistoryItem::snapshotAvailable).count());
      assertFalse(skillHist.get(2).snapshotAvailable());
      assertNull(skillHist.get(2).recordedMastery());

      // Grade, topic & skill filters + pagination (>20 practice attempts)
      var num01History = profiles.history(student, "ALL", 1, "TOP-NUM10", "NUM-01", 0);
      assertTrue(num01History.items().size() >= 4);
      assertEquals(1, num01History.items().get(0).gradeNumber());
      assertNotNull(num01History.items().get(0).topicName());
      assertEquals(0, profiles.history(student, "ALL", 2, null, null, 0).items().size());
      assertEquals(0, profiles.history(student, "ALL", 1, "TOP-OPS10", null, 0).items().size());
      assertEquals(0, profiles.history(student, "ALL", "OPS-01", 0).items().size());
      assertEquals(1, profiles.skills(student).get(0).gradeNumber());
      assertNotNull(profiles.skills(student).get(0).subjectName());
      // Multiple retries on the same exercise group into 1 history item with progression timeline
      String latestRetryRunId = runId;
      for (int i = 0; i < 3; i++) {
        var retry = tx.execute(t -> learning.openPractice(student, exercise, "lesson-num-count", true));
        @SuppressWarnings("unchecked")
        var retryRun = (Map<String, Object>) retry.get("run");
        latestRetryRunId = String.valueOf(retryRun.get("id"));
        final String currentRunId = latestRetryRunId;
        tx.execute(
            t ->
                learning.submitPractice(
                    student,
                    currentRunId,
                    correctAnswer(json, json.valueToTree(q), json.valueToTree(key))));
      }
      var groupedPractice = profiles.history(student, "PRACTICE", "NUM-01", 0);
      assertEquals(1, groupedPractice.items().size());
      assertEquals(4, groupedPractice.items().get(0).attemptCount());
      assertEquals(4, groupedPractice.items().get(0).correctAttemptCount());
      long latestAttemptId = Long.parseLong(latestRetryRunId.substring(8));
      var practiceDetail = profiles.practice(student, latestAttemptId);
      assertEquals(4, practiceDetail.attemptCount());
      assertEquals(4, practiceDetail.correctAttemptCount());
      assertEquals(4, practiceDetail.attempts().size());

      // Pagination across >20 distinct completed items (assessments)
      for (int i = 0; i < 19; i++) {
        sql(
            c,
            "INSERT INTO aitutor.assessment_sessions"
                + "(assessment_id,student_id,lesson_id,skill_id,question_set_version,"
                + "attempt_number,status,total_count,correct_count,started_at,completed_at) "
                + "SELECT assessment_id,student_id,lesson_id,skill_id,'legacy-page',"
                + (200 + i)
                + ",'COMPLETED',5,4,now()-interval '3 day',now()-interval '3 day' "
                + "FROM aitutor.assessment_sessions WHERE id="
                + id);
      }
      var page0 = profiles.history(student, "ASSESSMENT", "NUM-01", 0);
      var page1 = profiles.history(student, "ASSESSMENT", "NUM-01", 1);
      assertEquals(20, page0.items().size());
      assertTrue(page0.hasMore());
      assertEquals(2, page1.items().size());
      assertFalse(page1.hasMore());
    }
  }

  @Test void opsPracticeAssessmentAndPersistence() throws Exception {
    String url=database(); flyway(url,"18").migrate();
    var ds=new DriverManagerDataSource(url,USER,""); var jdbc=new JdbcTemplate(ds); var json=new ObjectMapper();
    var repo=new LearningRepository(jdbc,json); var curriculum=new CurriculumLearningService(repo);
    var grader=new GradingDispatcher(new Num01Grader(),new Num01Evidence()); var p=new OpsMasteryPolicies();
    var policies=new MasteryPolicyRegistry(List.of(p.ops01Policy(),p.ops02Policy(),p.ops03Policy(),p.ops04Policy(),p.ops05Policy(),p.ops06Policy(),p.ops07Policy(),p.ops08Policy(),p.ops09Policy()));
    var service=new StudentLearningService(repo,curriculum,grader,new Num01MasteryPolicy(),policies);
    var tx=new TransactionTemplate(new DataSourceTransactionManager(ds));
    try(Connection c=connect(url)) {
      sql(c,"INSERT INTO aitutor.users(username,role) VALUES ('ops-student','STUDENT'),('ops-other','STUDENT'),('ops-admin','ADMIN')");
      long student=number(c,"SELECT id FROM aitutor.users WHERE username='ops-student'");
      long other=number(c,"SELECT id FROM aitutor.users WHERE username='ops-other'");
      long adminId=number(c,"SELECT id FROM aitutor.users WHERE username='ops-admin'");
      sql(c,"INSERT INTO aitutor.admin_mfa_credentials(user_id,enabled_at) VALUES ("+adminId+",now())");
      var auth=mock(AdminAuthService.class); var adminSession=new MockHttpSession(); when(auth.mfaUser(adminSession)).thenReturn(adminId);
      var admin=new AdminAssessmentSetService(auth,new AdminAssessmentSetRepository(jdbc),service);
      for(int n=1;n<=9;n++) {
        String suffix=String.format("%02d",n), skill="skill-ops-"+suffix, lesson="lesson-ops-"+suffix, assessment="assessment-"+skill;
        assertEquals(lesson,curriculum.lesson(lesson).get("id"));
        @SuppressWarnings("unchecked") var lessonSkills=(List<Map<String,Object>>)curriculum.lesson(lesson).get("skills");
        @SuppressWarnings("unchecked") var details=(Map<String,Object>)lessonSkills.get(0).get("skill");
        assertFalse(((List<?>)details.get("prerequisiteSkillIds")).isEmpty());
        assertEquals(n<=4 || n==9 ? 1 : 0,((List<?>)details.get("additionalLearningOutcomes")).size());
        assertEquals(lesson,curriculum.material(lesson).get("lessonId"));
        var exercises=curriculum.practiceExercises(lesson); assertEquals(4,exercises.size());
        assertFalse(json.writeValueAsString(exercises).contains("matchingPairs"));
        assertFalse(json.writeValueAsString(exercises).contains("\"correct\""));
        for(var exercise:exercises) {
          var stored=repo.exercise(String.valueOf(exercise.get("id"))); var q=repo.object(stored.get("question")); var key=repo.object(stored.get("answer"));
          assertTrue(grader.grade(q,key,correctAnswer(json,json.valueToTree(q),json.valueToTree(key))).correct(),String.valueOf(exercise.get("id")));
        }
        String exercise=String.valueOf(exercises.get(0).get("id")); var opened=tx.execute(t -> service.openPractice(student,exercise,lesson,false));
        @SuppressWarnings("unchecked") var run=(Map<String,Object>)opened.get("run"); String runId=String.valueOf(run.get("id"));
        assertEquals(skill,run.get("skillId")); assertThrows(IllegalArgumentException.class,() -> tx.execute(t -> service.nextHint(other,runId)));
        assertEquals(1,tx.execute(t -> service.nextHint(student,runId)).get("sequenceNumber"));
        var stored=repo.exercise(exercise); var q=repo.object(stored.get("question")); var key=repo.object(stored.get("answer"));
        assertEquals(true,tx.execute(t -> service.submitPractice(student,runId,correctAnswer(json,json.valueToTree(q),json.valueToTree(key)))).get("correct"));
        assertTrue(((List<?>)service.completedPractice(student,lesson).get("exerciseIds")).contains(exercise));
        assertEquals(0,number(c,"SELECT count(*) FROM aitutor.mastery WHERE student_id="+student+" AND skill_id=(SELECT id FROM aitutor.skills WHERE code='OPS-"+suffix+"')"));
        long set=number(c,"SELECT q.id FROM aitutor.assessment_question_sets q JOIN aitutor.skills s ON s.id=q.skill_id WHERE s.code='OPS-"+suffix+"' AND q.set_code='A'");
        tx.executeWithoutResult(t -> admin.select(adminSession,set));
        var session=tx.execute(t -> service.startSession(student,assessment)); String sessionId=String.valueOf(session.get("id"));
        assertEquals(sessionId,tx.execute(t -> service.startSession(student,assessment)).get("id"));
        assertFalse(json.writeValueAsString(session).contains("matchingPairs"));
        assertThrows(IllegalArgumentException.class,() -> tx.execute(t -> service.complete(other,sessionId)));
        answerSession(service,tx,c,student,sessionId);
        var result=tx.execute(t -> service.complete(student,sessionId)); assertEquals(5,result.get("correctCount")); assertEquals("MASTERED",result.get("mastery"));
        var reload=new LearningRepository(new JdbcTemplate(new DriverManagerDataSource(url,USER,"")),json);
        var reloaded=new StudentLearningService(reload,new CurriculumLearningService(reload),grader,new Num01MasteryPolicy(),policies);
        assertTrue(((List<?>)reloaded.completedPractice(student,lesson).get("exerciseIds")).contains(exercise));
        assertEquals("MASTERED",reloaded.mastery(student,skill).get("level"));
        assertEquals(1,new TeacherLearningRepository(jdbc).sessions(student,number(c,"SELECT id FROM aitutor.skills WHERE code='OPS-"+suffix+"'")).size());
      }
    }
  }

  @Test void num04To08PracticeAssessmentAndPersistence() throws Exception {
    String url=database(); flyway(url,"16").migrate();
    var ds=new DriverManagerDataSource(url,USER,""); var jdbc=new JdbcTemplate(ds); var json=new ObjectMapper();
    var repo=new LearningRepository(jdbc,json); var curriculum=new CurriculumLearningService(repo);
    var grader=new GradingDispatcher(new Num01Grader(),new Num01Evidence());
    var service=new StudentLearningService(repo,curriculum,grader,new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()),new Num02VersionedMasteryPolicy(),new Num03VersionedMasteryPolicy(),
            new Num04VersionedMasteryPolicy(),new Num05VersionedMasteryPolicy(),new Num06VersionedMasteryPolicy(),new Num07VersionedMasteryPolicy(),new Num08VersionedMasteryPolicy())));
    var tx=new TransactionTemplate(new DataSourceTransactionManager(ds));
    try(Connection c=connect(url)) {
      sql(c,"INSERT INTO aitutor.users(username,role) VALUES ('num0408-student','STUDENT'),('num0408-other','STUDENT'),('num0408-admin','ADMIN')");
      long student=number(c,"SELECT id FROM aitutor.users WHERE username='num0408-student'");
      long other=number(c,"SELECT id FROM aitutor.users WHERE username='num0408-other'");
      long adminId=number(c,"SELECT id FROM aitutor.users WHERE username='num0408-admin'");
      sql(c,"INSERT INTO aitutor.admin_mfa_credentials(user_id,enabled_at) VALUES ("+adminId+",now())");
      var auth=mock(AdminAuthService.class); var adminSession=new MockHttpSession(); when(auth.mfaUser(adminSession)).thenReturn(adminId);
      var admin=new AdminAssessmentSetService(auth,new AdminAssessmentSetRepository(jdbc),service);
      for(int n=4;n<=8;n++) {
        String skill=String.format("skill-num-%02d",n), lesson=n==4?"lesson-num-order":String.format("lesson-num-%02d",n);
        String assessment="assessment-"+skill;
        assertEquals(lesson,curriculum.lesson(lesson).get("id"));
        @SuppressWarnings("unchecked") var lessonSkills=(List<Map<String,Object>>)curriculum.lesson(lesson).get("skills");
        @SuppressWarnings("unchecked") var skillDetails=(Map<String,Object>)lessonSkills.get(0).get("skill");
        assertFalse(((List<?>)skillDetails.get("prerequisiteSkillIds")).isEmpty());
        assertEquals(lesson,curriculum.material(lesson).get("lessonId"));
        var exercises=curriculum.practiceExercises(lesson);
        assertEquals(n==6?10:8,exercises.size());
        assertFalse(json.writeValueAsString(exercises).contains("matchingPairs"));
        assertFalse(json.writeValueAsString(exercises).contains("sortingCorrectCategoryByObjectId"));
        assertFalse(json.writeValueAsString(curriculum.assessment(lesson)).contains("answer_key"));
        for (var publicQuestion:exercises) {
          var stored=repo.exercise(String.valueOf(publicQuestion.get("id")));
          var question=repo.object(stored.get("question")); var privateKey=repo.object(stored.get("answer"));
          assertEquals(question,publicQuestion);
          assertTrue(grader.grade(question,privateKey,correctAnswer(json,json.valueToTree(question),json.valueToTree(privateKey))).correct(),String.valueOf(publicQuestion.get("id")));
        }
        String exercise=String.valueOf(exercises.get(0).get("id"));
        var opened=tx.execute(t -> service.openPractice(student,exercise,lesson,false));
        @SuppressWarnings("unchecked") var run=(Map<String,Object>)opened.get("run"); String runId=String.valueOf(run.get("id"));
        assertEquals(skill,run.get("skillId")); assertEquals(lesson,run.get("lessonId"));
        assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.nextHint(other,runId)));
        assertEquals(1,tx.execute(t -> service.nextHint(student,runId)).get("sequenceNumber"));
        long attemptId=Long.parseLong(runId.substring(8));
        var q=json.readTree(text(c,"SELECT v.question_data::text FROM aitutor.attempts a JOIN aitutor.exercise_versions v ON v.id=a.exercise_version_id WHERE a.id="+attemptId));
        var k=json.readTree(text(c,"SELECT v.answer_key::text FROM aitutor.attempts a JOIN aitutor.exercise_versions v ON v.id=a.exercise_version_id WHERE a.id="+attemptId));
        var answer=correctAnswer(json,q,k);
        assertEquals(true,tx.execute(t -> service.submitPractice(student,runId,answer)).get("correct"));
        assertTrue(((List<?>)service.completedPractice(student,lesson).get("exerciseIds")).contains(exercise));
        assertEquals(List.of(),service.completedPractice(other,lesson).get("exerciseIds"));
        assertEquals(0,number(c,"SELECT count(*) FROM aitutor.mastery WHERE student_id="+student+" AND skill_id=(SELECT id FROM aitutor.skills WHERE code='NUM-"+String.format("%02d",n)+"')"));
        long setId=number(c,"SELECT q.id FROM aitutor.assessment_question_sets q JOIN aitutor.skills s ON s.id=q.skill_id WHERE s.code='NUM-"+String.format("%02d",n)+"' AND q.set_code='A'");
        tx.executeWithoutResult(t -> admin.select(adminSession,setId));
        var session=tx.execute(t -> service.startSession(student,assessment));
        String sessionId=String.valueOf(session.get("id"));
        assertEquals(assessment,session.get("assessmentId")); assertEquals(skill,session.get("skillId"));
        assertFalse(json.writeValueAsString(session).contains("answer_key"));
        assertFalse(json.writeValueAsString(session).contains("matchingPairs"));
        assertFalse(json.writeValueAsString(session).contains("sortingCorrectCategoryByObjectId"));
        assertEquals(sessionId,tx.execute(t -> service.startSession(student,assessment)).get("id"));
        assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.complete(other,sessionId)));
        answerSession(service,tx,c,student,sessionId);
        var result=tx.execute(t -> service.complete(student,sessionId));
        assertEquals(5,result.get("correctCount")); assertEquals("MASTERED",result.get("mastery"));
        assertEquals(assessment,result.get("assessmentId"));
        assertEquals(result,tx.execute(t -> service.complete(student,sessionId)));
        assertEquals("MASTERED",service.mastery(student,skill).get("level"));
        var reloadedRepo=new LearningRepository(new JdbcTemplate(new DriverManagerDataSource(url,USER,"")),json);
        var reloadedService=new StudentLearningService(reloadedRepo,new CurriculumLearningService(reloadedRepo),grader,new Num01MasteryPolicy(),
            new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()),new Num02VersionedMasteryPolicy(),new Num03VersionedMasteryPolicy(),
                new Num04VersionedMasteryPolicy(),new Num05VersionedMasteryPolicy(),new Num06VersionedMasteryPolicy(),new Num07VersionedMasteryPolicy(),new Num08VersionedMasteryPolicy())));
        assertTrue(((List<?>)reloadedService.completedPractice(student,lesson).get("exerciseIds")).contains(exercise));
        assertEquals("MASTERED",reloadedService.mastery(student,skill).get("level"));
        assertEquals(assessment,reloadedService.latestAssessmentResult(student,lesson).get("assessmentId"));
        if(n==6 || n==7) assertEquals("CLIENT_REPORTED_UNVERIFIED",text(c,"SELECT evidence_summary->>'recognition' FROM aitutor.assessment_result_snapshots WHERE session_id="+Long.parseLong(sessionId.substring(8))));
        assertEquals(1,new TeacherLearningRepository(jdbc).sessions(student,number(c,"SELECT id FROM aitutor.skills WHERE code='NUM-"+String.format("%02d",n)+"'")).size());
      }
    }
  }

  @Test void num09To16PracticeAssessmentAndPersistence() throws Exception {
    String url=database();
    flyway(url,"17").migrate();
    var ds=new DriverManagerDataSource(url,USER,""); var jdbc=new JdbcTemplate(ds); var json=new ObjectMapper();
    var repo=new LearningRepository(jdbc,json); var curriculum=new CurriculumLearningService(repo);
    var grader=new GradingDispatcher(new Num01Grader(),new Num01Evidence());
    var p=new Num09To16MasteryPolicies();
    var policies=new MasteryPolicyRegistry(List.of(p.num09Policy(),p.num10Policy(),p.num11Policy(),p.num12Policy(),
        p.num13Policy(),p.num14Policy(),p.num15Policy(),p.num16Policy()));
    var service=new StudentLearningService(repo,curriculum,grader,new Num01MasteryPolicy(),policies);
    var tx=new TransactionTemplate(new DataSourceTransactionManager(ds));
    try(Connection c=connect(url)) {
      sql(c,"INSERT INTO aitutor.users(username,role) VALUES ('num0916-student','STUDENT'),('num0916-other','STUDENT'),('num0916-admin','ADMIN')");
      long student=number(c,"SELECT id FROM aitutor.users WHERE username='num0916-student'");
      long other=number(c,"SELECT id FROM aitutor.users WHERE username='num0916-other'");
      long adminId=number(c,"SELECT id FROM aitutor.users WHERE username='num0916-admin'");
      sql(c,"INSERT INTO aitutor.admin_mfa_credentials(user_id,enabled_at) VALUES ("+adminId+",now())");
      var auth=mock(AdminAuthService.class); var adminSession=new MockHttpSession(); when(auth.mfaUser(adminSession)).thenReturn(adminId);
      var admin=new AdminAssessmentSetService(auth,new AdminAssessmentSetRepository(jdbc),service);
      for(int n=9;n<=16;n++) {
        String skill=String.format("skill-num-%02d",n), lesson=String.format("lesson-num-%02d",n), assessment="assessment-"+skill;
        assertEquals(lesson,curriculum.lesson(lesson).get("id"));
        assertEquals(lesson,curriculum.material(lesson).get("lessonId"));
        var exercises=curriculum.practiceExercises(lesson);
        assertEquals(8,exercises.size());
        String publicJson=json.writeValueAsString(exercises);
        assertFalse(publicJson.contains("matchingPairs"));
        assertFalse(publicJson.contains("sortingCorrectCategoryByObjectId"));
        assertFalse(publicJson.contains("listeningNumber"));
        for(var exercise:exercises) {
          var stored=repo.exercise(String.valueOf(exercise.get("id")));
          var q=repo.object(stored.get("question")); var key=repo.object(stored.get("answer"));
          assertTrue(grader.grade(q,key,correctAnswer(json,json.valueToTree(q),json.valueToTree(key))).correct(),String.valueOf(exercise.get("id")));
        }
        String exercise=String.valueOf(exercises.get(0).get("id"));
        var opened=tx.execute(t -> service.openPractice(student,exercise,lesson,false));
        @SuppressWarnings("unchecked") var run=(Map<String,Object>)opened.get("run"); String runId=String.valueOf(run.get("id"));
        assertEquals(skill,run.get("skillId"));
        assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.nextHint(other,runId)));
        assertEquals(1,tx.execute(t -> service.nextHint(student,runId)).get("sequenceNumber"));
        var stored=repo.exercise(exercise); var q=repo.object(stored.get("question")); var key=repo.object(stored.get("answer"));
        assertEquals(true,tx.execute(t -> service.submitPractice(student,runId,correctAnswer(json,json.valueToTree(q),json.valueToTree(key)))).get("correct"));
        assertTrue(((List<?>)service.completedPractice(student,lesson).get("exerciseIds")).contains(exercise));
        assertEquals(0,number(c,"SELECT count(*) FROM aitutor.mastery WHERE student_id="+student+" AND skill_id=(SELECT id FROM aitutor.skills WHERE code='NUM-"+String.format("%02d",n)+"')"));
        long setId=number(c,"SELECT q.id FROM aitutor.assessment_question_sets q JOIN aitutor.skills s ON s.id=q.skill_id WHERE s.code='NUM-"+String.format("%02d",n)+"' AND q.set_code='A'");
        tx.executeWithoutResult(t -> admin.select(adminSession,setId));
        var session=tx.execute(t -> service.startSession(student,assessment)); String sessionId=String.valueOf(session.get("id"));
        String sessionJson=json.writeValueAsString(session);
        assertFalse(sessionJson.contains("matchingPairs"));
        assertFalse(sessionJson.contains("sortingCorrectCategoryByObjectId"));
        assertFalse(sessionJson.contains("listeningNumber"));
        assertEquals(sessionId,tx.execute(t -> service.startSession(student,assessment)).get("id"));
        assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.complete(other,sessionId)));
        answerSession(service,tx,c,student,sessionId);
        var result=tx.execute(t -> service.complete(student,sessionId));
        String expected=n==12 || n==13 ? "NEARLY_MASTERED" : "MASTERED";
        assertEquals(5,result.get("correctCount")); assertEquals(expected,result.get("mastery"));
        assertEquals(expected,service.mastery(student,skill).get("level"));
        if(n==13) assertEquals("CLIENT_REPORTED_UNVERIFIED",text(c,"SELECT evidence_summary->>'recognition' FROM aitutor.assessment_result_snapshots WHERE session_id="+Long.parseLong(sessionId.substring(8))));
        var reloadedRepo=new LearningRepository(new JdbcTemplate(new DriverManagerDataSource(url,USER,"")),json);
        var reloadedService=new StudentLearningService(reloadedRepo,new CurriculumLearningService(reloadedRepo),grader,new Num01MasteryPolicy(),policies);
        assertTrue(((List<?>)reloadedService.completedPractice(student,lesson).get("exerciseIds")).contains(exercise));
        assertEquals(expected,reloadedService.mastery(student,skill).get("level"));
        assertEquals(1,new TeacherLearningRepository(jdbc).sessions(student,number(c,"SELECT id FROM aitutor.skills WHERE code='NUM-"+String.format("%02d",n)+"'")).size());
      }
    }
  }

  @Test void v15AdminSelectionKeepsActiveSessionAndValidatesDrafts() throws Exception {
    String url=database(); flyway(url,"15").migrate();
    var ds=new DriverManagerDataSource(url,USER,""); var jdbc=new JdbcTemplate(ds);
    var repo=new LearningRepository(jdbc,new ObjectMapper());
    var learning=new StudentLearningService(repo,new CurriculumLearningService(repo),new GradingDispatcher(new Num01Grader(),new Num01Evidence()),
        new Num01MasteryPolicy(),new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()),new Num02VersionedMasteryPolicy(),new Num03VersionedMasteryPolicy())));
    var tx=new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c=connect(url)) {
      sql(c,"INSERT INTO aitutor.users(username,role,status) VALUES ('admin-test','ADMIN','ACTIVE'),('v15-student','STUDENT','ACTIVE'),('v15-other','STUDENT','ACTIVE'),('v15-default','STUDENT','ACTIVE')");
      long adminId=number(c,"SELECT id FROM aitutor.users WHERE username='admin-test'");
      sql(c,"INSERT INTO aitutor.admin_mfa_credentials(user_id,enabled_at) VALUES ("+adminId+",now())");
      long student=number(c,"SELECT id FROM aitutor.users WHERE username='v15-student'");
      long other=number(c,"SELECT id FROM aitutor.users WHERE username='v15-other'");
      long defaultStudent=number(c,"SELECT id FROM aitutor.users WHERE username='v15-default'");
      long setA=number(c,"SELECT q.id FROM aitutor.assessment_question_sets q JOIN aitutor.skills s ON s.id=q.skill_id WHERE s.code='NUM-02' AND q.set_code='A'");
      long setB=number(c,"SELECT q.id FROM aitutor.assessment_question_sets q JOIN aitutor.skills s ON s.id=q.skill_id WHERE s.code='NUM-02' AND q.set_code='B'");
      var auth=mock(AdminAuthService.class); var session=new MockHttpSession(); when(auth.mfaUser(session)).thenReturn(adminId);
      var admin=new AdminAssessmentSetService(auth,new AdminAssessmentSetRepository(jdbc),learning);
      assertTrue(admin.list(session).stream().anyMatch(row -> ((Number)row.get("id")).longValue()==setB && Boolean.FALSE.equals(row.get("selected"))));
      var first=tx.execute(t -> learning.startSession(student,"assessment-skill-num-02"));
      assertEquals("num02-assessment-set-a",first.get("questionSetVersion"));
      long draftA=tx.execute(t -> admin.cloneDraft(session,setA));
      tx.executeWithoutResult(t -> admin.publish(session,draftA));
      var defaultSession=tx.execute(t -> learning.startSession(defaultStudent,"assessment-skill-num-02"));
      assertEquals(setA,number(c,"SELECT question_set_id FROM aitutor.assessment_sessions WHERE id="+String.valueOf(defaultSession.get("id")).substring(8)));
      tx.executeWithoutResult(t -> admin.select(session,setB));
      assertTrue(admin.list(session).stream().anyMatch(row -> ((Number)row.get("id")).longValue()==setB && Boolean.TRUE.equals(row.get("selected"))));
      assertEquals(first.get("id"),tx.execute(t -> learning.startSession(student,"assessment-skill-num-02")).get("id"));
      assertEquals("num02-assessment-set-b",tx.execute(t -> learning.startSession(other,"assessment-skill-num-02")).get("questionSetVersion"));
      long draft=tx.execute(t -> admin.cloneDraft(session,setB));
      var initial=tx.execute(t -> admin.questions(session,draft));
      var reversed=initial.stream().map(row -> ((Number)row.get("exercise_version_id")).longValue()).collect(java.util.stream.Collectors.toCollection(java.util.ArrayList::new));
      java.util.Collections.reverse(reversed);
      tx.executeWithoutResult(t -> admin.reorder(session,draft,reversed));
      assertEquals(reversed.get(0), ((Number)tx.execute(t -> admin.questions(session,draft)).get(0).get("exercise_version_id")).longValue());
      java.util.Collections.reverse(reversed);
      tx.executeWithoutResult(t -> admin.reorder(session,draft,reversed));
      var invalid=new java.util.ArrayList<>(reversed);
      long zero=initial.stream().filter(row -> "0".equals(row.get("displayed_number"))).mapToLong(row -> ((Number)row.get("exercise_version_id")).longValue()).findFirst().orElseThrow();
      long one=initial.stream().filter(row -> "1".equals(row.get("displayed_number"))).mapToLong(row -> ((Number)row.get("exercise_version_id")).longValue()).findFirst().orElseThrow();
      invalid.remove(zero); invalid.remove(one); invalid.add(0,one); invalid.add(0,zero);
      tx.executeWithoutResult(t -> admin.reorder(session,draft,invalid));
      assertThrows(IllegalArgumentException.class, () -> tx.executeWithoutResult(t -> admin.publish(session,draft)));
      assertEquals("DRAFT",text(c,"SELECT status FROM aitutor.assessment_question_sets WHERE id="+draft));
      tx.executeWithoutResult(t -> admin.reorder(session,draft,reversed));
      assertThrows(IllegalArgumentException.class, () -> tx.executeWithoutResult(t -> admin.select(session,draft)));
      assertThrows(SQLException.class, () -> sql(c,"INSERT INTO aitutor.assessment_set_selections(assessment_id,skill_id,lesson_id,question_set_id,selected_by) SELECT assessment_id,skill_id,lesson_id,id,"+adminId+" FROM aitutor.assessment_question_sets WHERE id="+draft+" ON CONFLICT(assessment_id) DO UPDATE SET question_set_id=excluded.question_set_id"));
      tx.executeWithoutResult(t -> admin.publish(session,draft));
      tx.executeWithoutResult(t -> admin.select(session,draft));
      assertThrows(IllegalArgumentException.class, () -> tx.executeWithoutResult(t -> admin.reorder(session,draft,List.of())));
      assertEquals(10,number(c,"SELECT count(*) FROM aitutor.audit_logs WHERE action LIKE 'ADMIN_ASSESSMENT_%'"));
      sql(c,"UPDATE aitutor.users SET status='INACTIVE' WHERE id="+adminId);
      assertThrows(com.aitutor.modules.auth.exception.AuthenticationRequiredException.class, () -> admin.list(session));
    }
  }

  @Test void cleanV1ToV12Upgrade() throws Exception {
    String url = database();
    flyway(url, "10").migrate();
    flyway(url, null).migrate();
    try (Connection c = connect(url)) {
      assertEquals(12, number(c, "SELECT max(version::int) FROM aitutor.flyway_schema_history WHERE success AND version ~ '^[0-9]+$'"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_question_sets"));
      String role = "v11_untrusted_" + UUID.randomUUID().toString().replace("-", "");
      sql(c, "CREATE ROLE " + role + " NOLOGIN");
      assertEquals(0, number(c, "SELECT CASE WHEN has_function_privilege('" + role + "','aitutor.publish_exercise_version(bigint)','EXECUTE') THEN 1 ELSE 0 END"));
      assertEquals(0, number(c, "SELECT CASE WHEN has_table_privilege('" + role + "','aitutor.assessment_question_sets','UPDATE') THEN 1 ELSE 0 END"));
    }
  }

  @Test void upgradePreservesHistoricalNum01AndTeacherReads() throws Exception {
    String url = database(); flyway(url, "10").migrate();
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role,grade_id) SELECT 'v11_student','STUDENT',id FROM aitutor.grades WHERE grade_number=1");
      sql(c, "INSERT INTO aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,question_set_version,attempt_number,status,completed_at,correct_count,total_count) "
          + "SELECT a.id,u.id,s.id,l.id,'legacy-set-a',1,'COMPLETED',now(),1,1 FROM aitutor.assessments a,aitutor.users u,aitutor.skills s,aitutor.lessons l WHERE u.username='v11_student' AND s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1");
      sql(c, "INSERT INTO aitutor.assessment_session_questions(session_id,exercise_id,exercise_version_id,order_index) SELECT x.id,e.id,v.id,1 FROM aitutor.assessment_sessions x,aitutor.exercises e JOIN aitutor.exercise_versions v ON v.exercise_id=e.id WHERE e.code='ASMT-N01-01' LIMIT 1");
      sql(c, "INSERT INTO aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,assessment_id,assessment_session_id,context,answer_data,is_correct,score,status,submitted_at) SELECT x.student_id,q.exercise_id,q.exercise_version_id,x.lesson_id,x.assessment_id,x.id,'ASSESSMENT','{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"saved\"}'::jsonb,true,1,'SUBMITTED',now() FROM aitutor.assessment_sessions x JOIN aitutor.assessment_session_questions q ON q.session_id=x.id");
      sql(c, "INSERT INTO aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,independent_correct_count) SELECT student_id,skill_id,'NEARLY_MASTERED',1,1,0 FROM aitutor.assessment_sessions");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='v11_student'");
      long skill = number(c, "SELECT id FROM aitutor.skills WHERE code='NUM-01'");
      String before = text(c, "SELECT answer_data::text FROM aitutor.attempts LIMIT 1");
      var ds = new DriverManagerDataSource(url, USER, "");
      var teacher = new TeacherLearningRepository(new JdbcTemplate(ds));
      var sessionsBefore = teacher.sessions(student, skill);
      var attemptsBefore = teacher.assessmentAttempts(student, skill);
      flyway(url, null).migrate();
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots"));
      assertEquals(before, text(c, "SELECT answer_data::text FROM aitutor.attempts LIMIT 1"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NULL AND policy_version IS NULL AND max_score IS NULL"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_session_questions"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.mastery WHERE mastery_level='NEARLY_MASTERED'"));
      assertEquals(sessionsBefore, teacher.sessions(student, skill));
      assertEquals(attemptsBefore, teacher.assessmentAttempts(student, skill));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications"));
      var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
      var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
          new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
          new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
      var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
      long oldSession = number(c, "SELECT id FROM aitutor.assessment_sessions WHERE student_id=" + student);
      assertEquals("DEVELOPING", tx.execute(t -> service.complete(student, "session-" + oldSession)).get("mastery"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.mastery WHERE mastery_level='NEARLY_MASTERED'"));
    }
  }

  @Test void publicationImmutabilityRetirementAndConcurrency() throws Exception {
    String url = database(); flyway(url, null).migrate();
    try (Connection c = connect(url)) {
      long version = number(c, "SELECT v.id FROM aitutor.exercise_versions v JOIN aitutor.exercises e ON e.id=v.exercise_id WHERE e.code='ASMT-N01-01'");
      long exercise = number(c, "SELECT exercise_id FROM aitutor.exercise_versions WHERE id=" + version);
      long set = number(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT a.id,s.id,l.id,'A',1,'policy-v1' FROM aitutor.assessments a,aitutor.skills s,aitutor.lessons l WHERE s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1 RETURNING id");
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + set));
      assertEquals("DRAFT", text(c, "SELECT status FROM aitutor.assessment_question_sets WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",1," + exercise + "," + version + ",1)"));
      var badReference = assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",2," + (exercise + 99999) + "," + version + ",1)"));
      assertEquals("23503", badReference.getSQLState());
      sql(c, "SELECT aitutor.publish_exercise_version(" + version + ")");
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET answer_key='{}'::jsonb WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET question_data='{}'::jsonb WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET grading_rule='{}'::jsonb WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET version_number=9 WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET exercise_id=exercise_id+10000 WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.exercise_versions WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.exercise_version_publications WHERE exercise_version_id=" + version));
      sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",1," + exercise + "," + version + ",1)");
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",1," + exercise + "," + version + ",1)"));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT assessment_id,skill_id,lesson_id,'A',1,'other' FROM aitutor.assessment_question_sets WHERE id=" + set));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + set);
      assertEquals(1, number(c, "SELECT max_score FROM aitutor.assessment_question_sets WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_set_questions SET order_index=2 WHERE question_set_id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_set_questions WHERE question_set_id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_question_sets SET policy_version='changed' WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_question_sets WHERE id=" + set));
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('session-student-1','STUDENT'),('session-student-2','STUDENT')");
      String sessionInsert = "INSERT INTO aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,question_set_version,attempt_number,total_count,question_set_id,policy_version,max_score) "
          + "SELECT assessment_id,(SELECT id FROM aitutor.users WHERE username='%s'),skill_id,lesson_id,'set-a',1,%d,id,policy_version,max_score FROM aitutor.assessment_question_sets WHERE id=" + set;
      assertThrows(SQLException.class, () -> sql(c, sessionInsert.formatted("session-student-1", 2)));
      long session = number(c, sessionInsert.formatted("session-student-1", 1) + " RETURNING id");
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_session_questions VALUES (" + session + "," + exercise + "," + version + ",2)"));
      sql(c, "INSERT INTO aitutor.assessment_session_questions VALUES (" + session + "," + exercise + "," + version + ",1)");
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_session_questions WHERE session_id=" + session));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_sessions SET policy_version='changed' WHERE id=" + session));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='RETIRED' WHERE id=" + set);
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, sessionInsert.formatted("session-student-2", 1)));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_session_questions WHERE session_id=" + session));

      long second = number(c, "INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key) VALUES (" + exercise + ",2,'{}','{}') RETURNING id");
      var start = new CountDownLatch(1); var pool = Executors.newFixedThreadPool(2);
      try {
        var tasks = List.of(version, second).stream().map(id -> pool.submit(() -> {
          try (Connection worker = connect(url)) { assertTrue(start.await(10, TimeUnit.SECONDS)); sql(worker, "SELECT aitutor.publish_exercise_version(" + id + ")"); return null; }
        })).toList();
        start.countDown();
        for (var task : tasks) task.get(20, TimeUnit.SECONDS);
      } finally { pool.shutdownNow(); }
      assertEquals(2, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications WHERE exercise_id=" + exercise));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications WHERE exercise_id=" + exercise + " AND is_current"));

      long third = number(c, "INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key) VALUES (" + exercise + ",3,'{}','{}') RETURNING id");
      try (Connection oldSnapshot = connect(url)) {
        oldSnapshot.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
        oldSnapshot.setAutoCommit(false);
        assertEquals("{}", text(oldSnapshot, "SELECT question_data::text FROM aitutor.exercise_versions WHERE id=" + third));
        sql(c, "SELECT aitutor.publish_exercise_version(" + third + ")");
        assertThrows(SQLException.class, () -> sql(oldSnapshot, "UPDATE aitutor.exercise_versions SET question_data='{\"tampered\":true}'::jsonb WHERE id=" + third));
        oldSnapshot.rollback();
      }
      assertEquals("{}", text(c, "SELECT question_data::text FROM aitutor.exercise_versions WHERE id=" + third));

      long otherVersion = number(c, "SELECT v.id FROM aitutor.exercise_versions v JOIN aitutor.exercises e ON e.id=v.exercise_id WHERE e.code='ASMT-N01-02'");
      long otherExercise = number(c, "SELECT exercise_id FROM aitutor.exercise_versions WHERE id=" + otherVersion);
      sql(c, "SELECT aitutor.publish_exercise_version(" + otherVersion + ")");
      long raceSet = number(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT assessment_id,skill_id,lesson_id,'B',1,'policy-v1' FROM aitutor.assessment_question_sets WHERE id=" + set + " RETURNING id");
      sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + raceSet + ",1," + exercise + "," + version + ",1)");
      var duplicateOrder = assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + raceSet + ",1," + otherExercise + "," + otherVersion + ",1)"));
      assertEquals("23505", duplicateOrder.getSQLState());
      try (Connection publisher = connect(url)) {
        publisher.setAutoCommit(false);
        sql(publisher, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + raceSet);
        var started = new CountDownLatch(1); var workers = Executors.newSingleThreadExecutor();
        try {
          var edit = workers.submit(() -> {
            try (Connection editor = connect(url)) {
              started.countDown();
              try { sql(editor, "INSERT INTO aitutor.assessment_set_questions VALUES (" + raceSet + ",2," + otherExercise + "," + otherVersion + ",1)"); return true; }
              catch (SQLException expected) { return false; }
            }
          });
          assertTrue(started.await(10, TimeUnit.SECONDS));
          publisher.commit();
          assertFalse(edit.get(20, TimeUnit.SECONDS), "Concurrent edit must not modify a published set");
        } finally { workers.shutdownNow(); }
      }
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_set_questions WHERE question_set_id=" + raceSet));
    }
  }

  @Test void legacyAndVerifiedVersionedAssessmentsPreserveOwnershipAndHistory() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var jdbc = new JdbcTemplate(ds);
    var repo = new LearningRepository(jdbc, new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('flow-student','STUDENT'),('other-student','STUDENT'),('race-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='flow-student'");
      long other = number(c, "SELECT id FROM aitutor.users WHERE username='other-student'");
      long race = number(c, "SELECT id FROM aitutor.users WHERE username='race-student'");
      String publicAssessment = "assessment-num-01-a";
      sql(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT a.id,s.id,l.id,'DRAFT-ONLY',1,'num01-v1' FROM aitutor.assessments a,aitutor.skills s,aitutor.lessons l WHERE s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1");
      var legacy = tx.execute(t -> service.startSession(student, publicAssessment));
      String legacyId = String.valueOf(legacy.get("id"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NOT NULL"));
      registerNum01Fixture(c);
      assertEquals(legacyId, tx.execute(t -> service.startSession(student, publicAssessment)).get("id"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.startAssessmentAttempt(other, legacyId, "asmt-n01-01")));
      answerSession(service, tx, c, student, legacyId);
      var firstResult = tx.execute(t -> service.complete(student, legacyId));
      assertEquals(5, firstResult.get("correctCount"));
      assertEquals(firstResult, tx.execute(t -> service.complete(student, legacyId)));
      long legacyNumeric = Long.parseLong(legacyId.substring(8));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE session_id=" + legacyNumeric + " AND student_id=" + student + " AND policy_id='NUM-01' AND policy_version='num01-v1' AND question_count=5 AND valid_count=5 AND correct_count=5"));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_result_snapshots SET mastery_level='DEVELOPING' WHERE session_id=" + legacyNumeric));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_result_snapshots WHERE session_id=" + legacyNumeric));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_result_snapshots SELECT * FROM aitutor.assessment_result_snapshots WHERE session_id=" + legacyNumeric));
      String masteryTime = text(c, "SELECT last_assessed_at::text FROM aitutor.mastery WHERE student_id=" + student);
      tx.execute(t -> service.complete(student, legacyId));
      assertEquals(masteryTime, text(c, "SELECT last_assessed_at::text FROM aitutor.mastery WHERE student_id=" + student));

      var versioned = tx.execute(t -> service.startSession(student, publicAssessment));
      String versionedId = String.valueOf(versioned.get("id"));
      assertEquals("num01-assessment-set-a", versioned.get("questionSetVersion"));
      assertEquals(versionedId, tx.execute(t -> service.startSession(student, publicAssessment)).get("id"));
      assertFalse(new ObjectMapper().writeValueAsString(versioned).contains("answer_key"));
      assertFalse(new ObjectMapper().writeValueAsString(versioned).contains("grading_rule"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.startAssessmentAttempt(student, versionedId, "asmt-n01-b-01")));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NOT NULL AND policy_version='num01-v1' AND max_score=5"));
      long originalVersion = number(c, "SELECT exercise_version_id FROM aitutor.assessment_session_questions WHERE session_id=" + Long.parseLong(versionedId.substring(8)) + " ORDER BY order_index LIMIT 1");
      long newer = number(c, "INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT exercise_id,2,question_data,answer_key,grading_rule FROM aitutor.exercise_versions WHERE id=" + originalVersion + " RETURNING id");
      sql(c, "SELECT aitutor.publish_exercise_version(" + newer + ")");
      assertEquals(originalVersion, number(c, "SELECT exercise_version_id FROM aitutor.assessment_session_questions WHERE session_id=" + Long.parseLong(versionedId.substring(8)) + " ORDER BY order_index LIMIT 1"));
      String firstExercise = text(c, "SELECT v.question_data->>'id' FROM aitutor.assessment_session_questions q JOIN aitutor.exercise_versions v ON v.id=q.exercise_version_id WHERE q.session_id=" + Long.parseLong(versionedId.substring(8)) + " ORDER BY q.order_index LIMIT 1");
      String mismatchId = String.valueOf(tx.execute(t -> service.startAssessmentAttempt(student, versionedId, firstExercise)).get("id"));
      long mismatchNumericId = Long.parseLong(mismatchId.substring(8));
      sql(c, "UPDATE aitutor.attempts SET exercise_version_id=" + newer + " WHERE id=" + mismatchNumericId);
      var tamperedDraft = new ObjectMapper().readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"count-1\"}");
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.saveDraft(student, mismatchId, tamperedDraft)));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.complete(student, versionedId)));
      sql(c, "UPDATE aitutor.attempts SET exercise_version_id=" + originalVersion + " WHERE id=" + mismatchNumericId);
      answerSession(service, tx, c, student, versionedId);
      var completeWorkers = Executors.newFixedThreadPool(2); var completeGate = new CountDownLatch(1);
      Map<String, Object> secondResult;
      try {
        var completions = java.util.stream.IntStream.range(0, 2).mapToObj(i -> completeWorkers.submit(() -> {
          assertTrue(completeGate.await(10, TimeUnit.SECONDS));
          return tx.execute(t -> service.complete(student, versionedId));
        })).toList();
        completeGate.countDown();
        secondResult = completions.get(0).get(20, TimeUnit.SECONDS);
        assertEquals(secondResult, completions.get(1).get(20, TimeUnit.SECONDS));
      } finally { completeWorkers.shutdownNow(); }
      assertEquals(5, secondResult.get("correctCount"));
      assertEquals(2, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student));
      assertEquals(secondResult, tx.execute(t -> service.complete(student, versionedId)));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NOT NULL AND earned_score=5"));
      var teacher = new TeacherLearningRepository(jdbc);
      long skill = number(c, "SELECT id FROM aitutor.skills WHERE code='NUM-01'");
      assertEquals(2, teacher.sessions(student, skill).size());
      assertEquals(10, teacher.assessmentAttempts(student, skill).size());

      var workers = Executors.newFixedThreadPool(2); var gate = new CountDownLatch(1);
      try {
        var futures = java.util.stream.IntStream.range(0, 2).mapToObj(i -> workers.submit(() -> {
          assertTrue(gate.await(10, TimeUnit.SECONDS));
          return tx.execute(t -> service.startSession(race, publicAssessment)).get("id");
        })).toList();
        gate.countDown();
        assertEquals(futures.get(0).get(20, TimeUnit.SECONDS), futures.get(1).get(20, TimeUnit.SECONDS));
      } finally { workers.shutdownNow(); }
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + race + " AND status='IN_PROGRESS'"));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='RETIRED' WHERE set_code='A'");
      assertThrows(IllegalStateException.class, () -> tx.execute(t -> service.startSession(other, publicAssessment)));
      assertEquals(10, number(c, "SELECT count(*) FROM aitutor.attempts WHERE student_id=" + student + " AND context='ASSESSMENT'"));
    }
  }

  @Test void snapshotFailureRollsBackAssessmentAndMastery() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('rollback-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='rollback-student'");
      String id = String.valueOf(tx.execute(t -> service.startSession(student, "assessment-num-01-a")).get("id"));
      long pendingId = Long.parseLong(id.substring(8));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_result_snapshots(session_id,student_id,skill_id,policy_id,policy_version,mastery_level,question_count,valid_count,correct_count,independent_correct_count,representation_count,normalized_score,evidence_summary,completed_at) SELECT id,student_id,skill_id,'NUM-01','num01-v1','DEVELOPING',total_count,total_count,0,0,1,0,'{}',now() FROM aitutor.assessment_sessions WHERE id=" + pendingId));
      answerSession(service, tx, c, student, id);
      sql(c, "CREATE FUNCTION aitutor.test_reject_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test'; END $$");
      sql(c, "CREATE TRIGGER test_reject BEFORE INSERT ON aitutor.assessment_result_snapshots FOR EACH ROW EXECUTE FUNCTION aitutor.test_reject_snapshot()");
      assertThrows(RuntimeException.class, () -> tx.execute(t -> service.complete(student, id)));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + student + " AND status='COMPLETED'"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.attempts WHERE student_id=" + student + " AND is_correct IS NOT NULL"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.mastery WHERE student_id=" + student));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student));
      sql(c, "DROP TRIGGER test_reject ON aitutor.assessment_result_snapshots");
      tx.execute(t -> service.complete(student, id));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student));
    }
  }

  @Test void num02PracticeAndAssessmentPersistWithUnverifiedRecognition() throws Exception {
    String url = database(); flyway(url, "13").migrate();
    var ds = new DriverManagerDataSource(url, USER, ""); var jdbc = new JdbcTemplate(ds);
    var repo = new LearningRepository(jdbc, new ObjectMapper()); var curriculum = new CurriculumLearningService(repo);
    var service = new StudentLearningService(repo, curriculum, new GradingDispatcher(new Num01Grader(), new Num01Evidence()),
        new Num01MasteryPolicy(), new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()), new Num02VersionedMasteryPolicy())));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('num02-student','STUDENT'),('num02-other','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='num02-student'");
      long other = number(c, "SELECT id FROM aitutor.users WHERE username='num02-other'");
      assertEquals("lesson-num-count", curriculum.lesson("lesson-num-count").get("id"));
      assertEquals(7, curriculum.practiceExercises("lesson-num-count").size());
      assertEquals(5, ((List<?>) curriculum.assessment("lesson-num-count").get("exercises")).size());
      assertEquals("lesson-num-read", curriculum.lesson("lesson-num-read").get("id"));
      assertEquals(11, curriculum.practiceExercises("lesson-num-read").size());
      assertEquals("exercise-n02-speak-8", curriculum.practiceExercises("lesson-num-read").get(0).get("id"));
      assertEquals("skill-num-02-speak_number-10", curriculum.practiceExercises("lesson-num-read").get(10).get("id"));
      assertEquals(11, ((List<?>) curriculum.assessment("lesson-num-read").get("exercises")).size());
      assertFalse(new ObjectMapper().writeValueAsString(curriculum.assessment("lesson-num-read")).contains("answer_key"));
      var opened = tx.execute(t -> service.openPractice(student, "exercise-n02-speak-8", "lesson-num-read", false));
      @SuppressWarnings("unchecked") var run = (Map<String,Object>) opened.get("run");
      String runId = String.valueOf(run.get("id"));
      assertEquals("skill-num-02", run.get("skillId"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.nextHint(other, runId)));
      assertEquals(1, tx.execute(t -> service.nextHint(student, runId)).get("sequenceNumber"));
      var failure = new ObjectMapper().readTree("{\"type\":\"SPEAK_NUMBER\",\"recognitionStatus\":\"ERROR\"}");
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.submitPractice(student, runId, failure)));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.attempts WHERE student_id=" + student + " AND is_correct IS NOT NULL"));
      var correct = new ObjectMapper().readTree("{\"type\":\"SPEAK_NUMBER\",\"transcript\":\"tám\"}");
      assertEquals(true, tx.execute(t -> service.submitPractice(student, runId, correct)).get("correct"));
      assertEquals(List.of("exercise-n02-speak-8"), service.completedPractice(student, "lesson-num-read").get("exerciseIds"));
      assertEquals(List.of(), service.completedPractice(other, "lesson-num-read").get("exerciseIds"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.hint_usages h JOIN aitutor.attempts a ON a.id=h.attempt_id WHERE a.student_id=" + student));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.mastery WHERE student_id=" + student));
      assertEquals("skill-num-02", service.progress(student, "exercise-n02-speak-8").get("skillId"));
      var session = tx.execute(t -> service.startSession(student, "assessment-skill-num-02"));
      String sessionId = String.valueOf(session.get("id"));
      assertEquals(11, session.get("totalCount"));
      assertEquals(sessionId, tx.execute(t -> service.startSession(student, "assessment-skill-num-02")).get("id"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.complete(other, sessionId)));
      answerSession(service, tx, c, student, sessionId);
      var result = tx.execute(t -> service.complete(student, sessionId));
      assertEquals("MASTERED", result.get("mastery"));
      assertEquals(11, result.get("correctCount"));
      assertEquals("assessment-skill-num-02", result.get("assessmentId"));
      assertEquals(result, tx.execute(t -> service.complete(student, sessionId)));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student + " AND policy_id='NUM-02' AND policy_version='num02-v1' AND correct_count=11 AND independent_correct_count=0 AND evidence_summary->>'recognition'='CLIENT_REPORTED_UNVERIFIED'"));
      assertEquals("MASTERED", service.mastery(student, "skill-num-02").get("level"));
      assertEquals(1, new TeacherLearningRepository(jdbc).sessions(student, number(c, "SELECT id FROM aitutor.skills WHERE code='NUM-02'")).size());
      var second = tx.execute(t -> service.startSession(student, "assessment-skill-num-02"));
      assertEquals("num02-assessment-set-a", second.get("questionSetVersion"));
      String secondId = String.valueOf(second.get("id"));
      answerSession(service, tx, c, student, secondId, 2);
      var secondResult = tx.execute(t -> service.complete(student, secondId));
      assertEquals(9, secondResult.get("correctCount"));
      assertEquals("NEARLY_MASTERED", secondResult.get("mastery"));
      assertEquals(2, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student));
    }
  }

  @Test void num03PracticeAndAssessmentPreserveUnverifiedHandwritingEvidence() throws Exception {
    String url = database(); flyway(url, "14").migrate();
    var ds = new DriverManagerDataSource(url, USER, ""); var jdbc = new JdbcTemplate(ds);
    var repo = new LearningRepository(jdbc, new ObjectMapper()); var curriculum = new CurriculumLearningService(repo);
    var service = new StudentLearningService(repo, curriculum, new GradingDispatcher(new Num01Grader(), new Num01Evidence()),
        new Num01MasteryPolicy(), new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()), new Num02VersionedMasteryPolicy(), new Num03VersionedMasteryPolicy())));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds)); var json = new ObjectMapper();
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('num03-student','STUDENT'),('num03-other','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='num03-student'");
      long other = number(c, "SELECT id FROM aitutor.users WHERE username='num03-other'");
      assertEquals("lesson-num-write", curriculum.lesson("lesson-num-write").get("id"));
      assertEquals(11, curriculum.practiceExercises("lesson-num-write").size());
      assertEquals("exercise-n03-write-5", curriculum.practiceExercises("lesson-num-write").get(0).get("id"));
      assertEquals(11, ((List<?>) curriculum.assessment("lesson-num-write").get("exercises")).size());
      assertEquals(11, curriculum.practiceExercises("lesson-num-read").size());
      assertEquals(7, curriculum.practiceExercises("lesson-num-count").size());
      assertFalse(json.writeValueAsString(curriculum.assessment("lesson-num-write")).contains("answer_key"));
      var opened = tx.execute(t -> service.openPractice(student, "exercise-n03-write-5", "lesson-num-write", false));
      @SuppressWarnings("unchecked") var run = (Map<String,Object>) opened.get("run");
      String runId = String.valueOf(run.get("id"));
      assertEquals("lesson-num-write", run.get("lessonId"));
      assertEquals("skill-num-03", run.get("skillId"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.nextHint(other, runId)));
      assertEquals(1, tx.execute(t -> service.nextHint(student, runId)).get("sequenceNumber"));
      var failure = json.readTree("{\"type\":\"WRITE_NUMBER\",\"recognitionStatus\":\"UNCERTAIN\"}");
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.submitPractice(student, runId, failure)));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.attempts WHERE student_id=" + student + " AND is_correct IS NOT NULL"));
      var correct = json.readTree("{\"type\":\"WRITE_NUMBER\",\"recognizedValue\":\"5\"}");
      assertEquals(true, tx.execute(t -> service.submitPractice(student, runId, correct)).get("correct"));
      assertEquals(List.of("exercise-n03-write-5"), service.completedPractice(student, "lesson-num-write").get("exerciseIds"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.mastery WHERE student_id=" + student));
      var session = tx.execute(t -> service.startSession(student, "assessment-skill-num-03"));
      String sessionId = String.valueOf(session.get("id"));
      assertEquals(11, session.get("totalCount"));
      assertEquals(sessionId, tx.execute(t -> service.startSession(student, "assessment-skill-num-03")).get("id"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.complete(other, sessionId)));
      answerSession(service, tx, c, student, sessionId);
      var result = tx.execute(t -> service.complete(student, sessionId));
      assertEquals("MASTERED", result.get("mastery")); assertEquals(11, result.get("correctCount"));
      assertEquals("assessment-skill-num-03", result.get("assessmentId"));
      assertEquals(result, tx.execute(t -> service.complete(student, sessionId)));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student + " AND policy_id='NUM-03' AND policy_version='num03-v1' AND correct_count=11 AND independent_correct_count=0 AND evidence_summary->>'recognition'='CLIENT_REPORTED_UNVERIFIED'"));
      assertEquals("MASTERED", service.mastery(student, "skill-num-03").get("level"));
      assertEquals(1, new TeacherLearningRepository(jdbc).sessions(student, number(c, "SELECT id FROM aitutor.skills WHERE code='NUM-03'")).size());
      var second = tx.execute(t -> service.startSession(student, "assessment-skill-num-03"));
      assertEquals("num03-assessment-set-a", second.get("questionSetVersion"));
      String secondId = String.valueOf(second.get("id")); answerSession(service, tx, c, student, secondId, 2);
      var secondResult = tx.execute(t -> service.complete(student, secondId));
      assertEquals(9, secondResult.get("correctCount")); assertEquals("NEARLY_MASTERED", secondResult.get("mastery"));
    }
  }

  @Test void changedLegacyContentCannotBeSilentlyRegistered() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('changed-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='changed-student'");
      sql(c, "UPDATE aitutor.exercise_versions SET answer_key=jsonb_set(answer_key,'{optionId}',to_jsonb('changed'::text)) WHERE id=(SELECT v.id FROM aitutor.exercise_versions v JOIN aitutor.exercises e ON e.id=v.exercise_id WHERE e.code='ASMT-N01-01')");
      registerNum01Fixture(c);
      assertThrows(IllegalStateException.class, () -> tx.execute(t -> service.startSession(student, "assessment-num-01-a")));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + student));
    }
  }

  @Test void inconsistentLegacyOrderCannotBeSilentlyRegistered() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('reordered-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='reordered-student'");
      sql(c, "UPDATE aitutor.assessment_exercises SET order_index=CASE order_index WHEN 1 THEN 2 WHEN 2 THEN 1 ELSE order_index END WHERE order_index IN (1,2)");
      registerNum01Fixture(c);
      assertThrows(IllegalStateException.class, () -> tx.execute(t -> service.startSession(student, "assessment-num-01-a")));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + student));
    }
  }

  private void registerNum01Fixture(Connection c) throws Exception {
    var versionIds = new java.util.ArrayList<Long>();
    try (Statement s = c.createStatement(); ResultSet r = s.executeQuery("SELECT v.id FROM aitutor.assessment_exercises ae JOIN aitutor.exercise_versions v ON v.exercise_id=ae.exercise_id AND v.version_number=1 ORDER BY ae.order_index")) {
      while (r.next()) versionIds.add(r.getLong(1));
    }
    assertEquals(10, versionIds.size());
    for (long id : versionIds) sql(c, "SELECT aitutor.publish_exercise_version(" + id + ")");
    for (String code : List.of("A", "B")) {
      long id = number(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT a.id,s.id,l.id,'" + code + "',1,'num01-v1' FROM aitutor.assessments a,aitutor.skills s,aitutor.lessons l WHERE s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1 RETURNING id");
      int offset = "A".equals(code) ? 0 : 5;
      sql(c, "INSERT INTO aitutor.assessment_set_questions(question_set_id,order_index,exercise_id,exercise_version_id,points) SELECT " + id + ",ae.order_index-" + offset + ",ae.exercise_id,v.id,ae.points FROM aitutor.assessment_exercises ae JOIN aitutor.exercise_versions v ON v.exercise_id=ae.exercise_id AND v.version_number=1 WHERE ae.order_index BETWEEN " + (offset+1) + " AND " + (offset+5));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + id);
    }
  }

  private void answerSession(StudentLearningService service, TransactionTemplate tx, Connection c, long student, String sessionId) throws Exception {
    answerSession(service, tx, c, student, sessionId, 0);
  }

  private void answerSession(StudentLearningService service, TransactionTemplate tx, Connection c, long student, String sessionId, int wrongAnswers) throws Exception {
    long id = Long.parseLong(sessionId.substring(8)); var json = new ObjectMapper();
    int answered = 0;
    try (Statement statement = c.createStatement(); ResultSet r = statement.executeQuery("SELECT v.question_data::text,v.answer_key::text FROM aitutor.assessment_session_questions sq JOIN aitutor.exercise_versions v ON v.id=sq.exercise_version_id WHERE sq.session_id=" + id + " ORDER BY sq.order_index")) {
      while (r.next()) {
        var q = json.readTree(r.getString(1)); var key = json.readTree(r.getString(2));
        String exercise = q.path("id").asText();
        var attempt = tx.execute(t -> service.startAssessmentAttempt(student, sessionId, exercise));
        String attemptId = String.valueOf(attempt.get("id"));
        ObjectNode answer = json.createObjectNode().put("type", q.path("type").asText());
        switch (q.path("type").asText()) {
          case "MULTIPLE_CHOICE" -> answer.put("optionId", key.path("optionId").asText());
          case "TAP_TO_COUNT" -> { answer.put("optionId", key.path("optionId").asText()); answer.set("objectIds", key.path("objectIds")); }
          case "DRAG_DROP" -> { var ids = answer.putArray("itemIds"); for (int i=0;i<key.path("count").asInt();i++) ids.add(q.path("objects").get(i).path("id").asText()); }
          case "SPEAK_NUMBER" -> answer.put("transcript", String.valueOf(answered < wrongAnswers ? (key.path("value").asInt() + 1) % 11 : key.path("value").asInt()));
          case "WRITE_NUMBER" -> answer.put("recognizedValue", String.valueOf(answered < wrongAnswers ? (key.path("value").asInt() + 1) % 11 : key.path("value").asInt()));
          case "FILL_BLANK" -> answer.put("value",key.path("value").asInt());
          case "ORDERING" -> answer.set("numbers",key.path("numbers"));
          case "MATCHING" -> answer.set("pairs",key.path("pairs"));
          case "SORTING" -> answer.set("categoryByObjectId",key.path("categoryByObjectId"));
          case "PLACE_VALUE" -> { answer.put("tens",key.path("tens").asInt()); answer.put("units",key.path("units").asInt()); }
          case "OPS_ACTIVITY" -> operationsAnswer(answer,q,key);
          default -> throw new AssertionError("Unexpected NUM-01 type");
        }
        assertEquals(Map.of("saved", true), tx.execute(t -> service.saveDraft(student, attemptId, answer)));
        answered++;
        assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.nextHint(student, attemptId)));
      }
    }
  }

  private ObjectNode correctAnswer(ObjectMapper json, com.fasterxml.jackson.databind.JsonNode q, com.fasterxml.jackson.databind.JsonNode key) {
    var answer=json.createObjectNode().put("type",q.path("type").asText());
    switch(q.path("type").asText()) {
      case "MULTIPLE_CHOICE" -> answer.put("optionId",key.path("optionId").asText());
      case "DRAG_DROP" -> { var ids=answer.putArray("itemIds"); for(int i=0;i<key.path("count").asInt();i++) ids.add(q.path("objects").get(i).path("id").asText()); }
      case "FILL_BLANK" -> answer.put("value",key.path("value").asInt());
      case "ORDERING" -> answer.set("numbers",key.path("numbers"));
      case "MATCHING" -> answer.set("pairs",key.path("pairs"));
      case "SORTING" -> answer.set("categoryByObjectId",key.path("categoryByObjectId"));
      case "PLACE_VALUE" -> { answer.put("tens",key.path("tens").asInt()); answer.put("units",key.path("units").asInt()); }
      case "OPS_ACTIVITY" -> operationsAnswer(answer,q,key);
      case "SPEAK_NUMBER" -> answer.put("transcript",key.path("value").asText());
      case "WRITE_NUMBER" -> answer.put("recognizedValue",key.path("value").asText());
      default -> throw new AssertionError("Unsupported test exercise");
    }
    return answer;
  }

  private void operationsAnswer(ObjectNode answer, com.fasterxml.jackson.databind.JsonNode q, com.fasterxml.jackson.databind.JsonNode key) {
    var config=q.path("operations"); String mode=config.path("mode").asText(); int left=config.path("left").asInt(), right=config.path("right").asInt();
    var selected=answer.putArray("selectedIds"); if(List.of("ADD_OBJECTS","REMOVE_OBJECTS","GROUP_SPLIT").contains(mode)) for(int i=1;i<=right;i++) selected.add("item-"+i);
    var cells=answer.putArray("cells"); for(int i=0;i<10;i++) { if("TEN_FRAME".equals(mode) && i<left) cells.add("A"); else if("TEN_FRAME".equals(mode) && i<left+right) cells.add("B"); else cells.addNull(); }
    int value=key.path("value").asInt(); answer.put("position","NUMBER_LINE".equals(mode) ? value : left); answer.put("jumps","NUMBER_LINE".equals(mode) ? right : 0);
    if("CHOICE".equals(mode)) for(int i=0;i<q.path("options").size();i++) if(q.path("options").get(i).path("id").asText().equals(key.path("optionId").asText())) value=i;
    answer.put("value",value);
  }
}
