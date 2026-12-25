import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.SQLWarning;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Dev-only JDBC runner: wipes and rebuilds the Teacher/Parent demo universe in ONE transaction.
 * Usage: DemoResetRunner (DryRun|Apply) wipe.sql seed.sql
 * DryRun prints the report and rolls back. Apply commits. Credentials come from the environment only.
 */
public final class DemoResetRunner {
  private static final Map<String, String> REPORT = new LinkedHashMap<>();

  static {
    REPORT.put("Lớp của demo_teacher",
        "select c.id, c.name, c.school_year, (select count(*) from aitutor.classroom_students s where s.classroom_id=c.id) students "
            + "from aitutor.classrooms c join aitutor.users u on u.id=c.teacher_id where u.username='demo_teacher' order by c.id");
    REPORT.put("Tổng số dòng",
        "select (select count(*) from aitutor.users where username like 'demo\\_hs%') demo_students, "
            + "(select count(*) from aitutor.assignments a join aitutor.users u on u.id=a.teacher_id where u.username='demo_teacher') assignments, "
            + "(select count(*) from aitutor.attempts a join aitutor.users u on u.id=a.student_id where u.username like 'demo\\_hs%' and a.context='PRACTICE') practice_attempts, "
            + "(select count(*) from aitutor.attempts a join aitutor.users u on u.id=a.student_id where u.username like 'demo\\_hs%' and a.context='ASSESSMENT') assessment_attempts, "
            + "(select count(*) from aitutor.error_evidences e join aitutor.attempts a on a.id=e.attempt_id join aitutor.users u on u.id=a.student_id where u.username like 'demo\\_hs%') evidences, "
            + "(select count(*) from aitutor.hint_usages h join aitutor.attempts a on a.id=h.attempt_id join aitutor.users u on u.id=a.student_id where u.username like 'demo\\_hs%') hints, "
            + "(select count(*) from aitutor.assessment_sessions s join aitutor.users u on u.id=s.student_id where u.username like 'demo\\_hs%') sessions, "
            + "(select count(*) from aitutor.recommendations r join aitutor.users u on u.id=r.teacher_id where u.username='demo_teacher') recommendations");
    REPORT.put("Từng học sinh",
        "select u.username, u.full_name, "
            + "(select count(*) from aitutor.classroom_students cs join aitutor.classrooms c on c.id=cs.classroom_id and c.teacher_id=(select id from aitutor.users where username='demo_teacher') where cs.student_id=u.id) in_class, "
            + "(select count(*) from aitutor.attempts a where a.student_id=u.id and a.context='PRACTICE') practice, "
            + "(select count(*) from aitutor.attempts a where a.student_id=u.id and a.context='PRACTICE' and a.is_correct) ok, "
            + "(select count(*) from aitutor.hint_usages h join aitutor.attempts a on a.id=h.attempt_id where a.student_id=u.id) hints, "
            + "(select count(*) from aitutor.error_evidences e join aitutor.attempts a on a.id=e.attempt_id where a.student_id=u.id) errors, "
            + "(select count(*) from aitutor.assessment_sessions s where s.student_id=u.id) tests, "
            + "(select string_agg(left(m.mastery_level,1), '' order by sk.code) from aitutor.mastery m join aitutor.skills sk on sk.id=m.skill_id where m.student_id=u.id) mastery_MND, "
            + "(select count(*) from aitutor.parent_student_links l where l.student_id=u.id) parents "
            + "from aitutor.users u where u.username like 'demo\\_hs%' order by u.username");
    REPORT.put("Bài đã giao (trạng thái người nhận)",
        "select a.assignment_type type, left(a.title,48) title, to_char(a.assigned_at at time zone 'Asia/Ho_Chi_Minh','MM-DD') assigned, "
            + "to_char(a.due_at at time zone 'Asia/Ho_Chi_Minh','MM-DD HH24:MI') due, "
            + "count(*) filter (where s.status='COMPLETED') done, count(*) filter (where s.status='IN_PROGRESS') doing, "
            + "count(*) filter (where s.status='ASSIGNED') todo, (select count(*) from aitutor.assignment_items i where i.assignment_id=a.id) items "
            + "from aitutor.assignments a join aitutor.users u on u.id=a.teacher_id and u.username='demo_teacher' "
            + "join aitutor.assignment_students s on s.assignment_id=a.id group by a.id order by a.assigned_at, a.assignment_type");
    // A mistake is a question whose LATEST valid attempt (practice or completed assessment) is wrong.
    REPORT.put("Câu đang sai (lần làm gần nhất) theo học sinh và kỹ năng",
        "with latest as (select distinct on (a.student_id, sk.id, a.exercise_id) a.student_id, sk.code skill, a.exercise_id, a.is_correct "
            + "from aitutor.attempts a join aitutor.users u on u.id=a.student_id and u.username like 'demo\\_hs%' "
            + "left join aitutor.assessment_sessions x on x.id=a.assessment_session_id "
            + "join aitutor.exercise_skills es on es.exercise_id=a.exercise_id "
            + "join aitutor.skills sk on sk.id=case when a.context='ASSESSMENT' then x.skill_id else es.skill_id end "
            + "where a.status='SUBMITTED' and a.submitted_at is not null and (a.context='PRACTICE' or x.status='COMPLETED') "
            + "order by a.student_id, sk.id, a.exercise_id, a.submitted_at desc, a.id desc) "
            + "select u.full_name, l.skill, count(*) wrong_questions from latest l join aitutor.users u on u.id=l.student_id "
            + "where not l.is_correct group by u.full_name, l.skill order by wrong_questions desc, u.full_name, l.skill");
    REPORT.put("Mức thành thạo theo kỹ năng",
        "select sk.code skill, count(*) filter (where m.mastery_level='MASTERED') mastered, count(*) filter (where m.mastery_level='NEARLY_MASTERED') nearly, "
            + "count(*) filter (where m.mastery_level='DEVELOPING') developing from aitutor.mastery m join aitutor.skills sk on sk.id=m.skill_id "
            + "join aitutor.users u on u.id=m.student_id where u.username like 'demo\\_hs%' group by sk.code order by sk.code");
  }

  private DemoResetRunner() {}

  public static void main(String[] args) throws Exception {
    if (args.length != 3 || !(args[0].equals("DryRun") || args[0].equals("Apply")))
      throw new IllegalArgumentException("Usage: <DryRun|Apply> <wipe.sql> <seed.sql>");
    boolean dryRun = args[0].equals("DryRun");
    String host = env("DB_HOST");
    String database = env("DB_NAME");
    if (!host.toLowerCase(Locale.ROOT).contains("supabase.com") || !database.equals("postgres"))
      throw new IllegalStateException("This demo reset is restricted to the approved Supabase postgres database.");
    String url = "jdbc:postgresql://" + host + ":" + env("DB_PORT") + "/" + database
        + "?sslmode=" + System.getenv().getOrDefault("DB_SSLMODE", "require");
    try (Connection connection = DriverManager.getConnection(url, env("DB_USERNAME"), env("DB_PASSWORD"))) {
      connection.setAutoCommit(false);
      try {
        for (int i = 1; i <= 2; i++) {
          String sql = Files.readString(Path.of(args[i])).replace("\uFEFF", "");
          try (Statement statement = connection.createStatement()) {
            statement.execute(sql);
            printWarnings(statement.getWarnings());
          }
        }
        for (Map.Entry<String, String> item : REPORT.entrySet()) printTable(connection, item.getKey(), item.getValue());
        if (dryRun) {
          connection.rollback();
          System.out.println("\nDRY RUN: everything above was rolled back; the database is unchanged.");
        } else {
          connection.commit();
          System.out.println("\nAPPLIED: demo data was wiped and rebuilt in one transaction.");
        }
      } catch (Exception error) {
        connection.rollback();
        throw error;
      }
    }
  }

  private static String env(String key) {
    String value = System.getenv(key);
    if (value == null || value.isBlank()) throw new IllegalStateException("Required environment setting is missing: " + key);
    return value;
  }

  private static void printWarnings(SQLWarning warning) {
    for (; warning != null; warning = warning.getNextWarning()) System.out.println("notice: " + warning.getMessage());
  }

  private static void printTable(Connection connection, String title, String sql) throws SQLException {
    System.out.println("\n== " + title);
    try (Statement statement = connection.createStatement(); ResultSet rows = statement.executeQuery(sql)) {
      ResultSetMetaData meta = rows.getMetaData();
      StringBuilder head = new StringBuilder();
      for (int i = 1; i <= meta.getColumnCount(); i++) head.append(i > 1 ? " | " : "").append(meta.getColumnLabel(i));
      System.out.println(head);
      while (rows.next()) {
        StringBuilder line = new StringBuilder();
        for (int i = 1; i <= meta.getColumnCount(); i++) line.append(i > 1 ? " | " : "").append(rows.getString(i));
        System.out.println(line);
      }
    }
  }
}
