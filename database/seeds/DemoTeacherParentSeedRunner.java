import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/** Small dev-only JDBC runner for demo_teacher_parent_seed.sql and cleanup.sql. */
public final class DemoTeacherParentSeedRunner {
  private static final String PASSWORD_TOKEN = "__DEMO_BCRYPT__";
  private static final Map<String, String> COUNTS = new LinkedHashMap<>();

  static {
    COUNTS.put("demo student accounts", "select count(*) from aitutor.users where username like 'demo_kha_tp26_%'");
    COUNTS.put("demo class 1B", "select count(*) from aitutor.classrooms where class_code='DEMO-KHA-TP26-1B'");
    COUNTS.put("demo class memberships", "select count(*) from aitutor.classroom_students cs join aitutor.users u on u.id=cs.student_id where u.username like 'demo_kha_tp26_%' and cs.classroom_id in (select id from aitutor.classrooms where class_code in ('C-bffc8350184a4cd4','DEMO-KHA-TP26-1B'))");
    COUNTS.put("demo assignments", "select count(*) from aitutor.assignments where left(title,length('[DEMO-KHA-TP26]'))='[DEMO-KHA-TP26]'");
    COUNTS.put("demo assignment items", "select count(*) from aitutor.assignment_items i join aitutor.assignments a on a.id=i.assignment_id where left(a.title,length('[DEMO-KHA-TP26]'))='[DEMO-KHA-TP26]'");
    COUNTS.put("demo assignment recipients", "select count(*) from aitutor.assignment_students x join aitutor.assignments a on a.id=x.assignment_id where left(a.title,length('[DEMO-KHA-TP26]'))='[DEMO-KHA-TP26]'");
    COUNTS.put("demo practice attempts", "select count(*) from aitutor.attempts where context='PRACTICE' and answer_data->>'demoSeed'='kha_teacher_parent_tp26'");
    COUNTS.put("demo error evidence", "select count(*) from aitutor.error_evidences e join aitutor.attempts a on a.id=e.attempt_id where a.answer_data->>'demoSeed'='kha_teacher_parent_tp26'");
    COUNTS.put("demo hint usages", "select count(*) from aitutor.hint_usages h join aitutor.attempts a on a.id=h.attempt_id where a.answer_data->>'demoSeed'='kha_teacher_parent_tp26'");
    COUNTS.put("recommendations for demo students", "select count(*) from aitutor.recommendations r join aitutor.users u on u.id=r.student_id where u.username like 'demo_kha_tp26_%'");
    COUNTS.put("demo assessment sessions", "select count(*) from aitutor.assessment_sessions where question_set_version like 'demo-kha-tp26:%'");
    COUNTS.put("demo assessment questions", "select count(*) from aitutor.assessment_session_questions q join aitutor.assessment_sessions s on s.id=q.session_id where s.question_set_version like 'demo-kha-tp26:%'");
    COUNTS.put("demo assessment attempts", "select count(*) from aitutor.attempts a join aitutor.assessment_sessions s on s.id=a.assessment_session_id where s.question_set_version like 'demo-kha-tp26:%'");
    COUNTS.put("immutable assessment snapshots", "select count(*) from aitutor.assessment_result_snapshots r join aitutor.assessment_sessions s on s.id=r.session_id where s.question_set_version like 'demo-kha-tp26:%'");
    COUNTS.put("mastery rows backed by demo snapshots", "select count(*) from aitutor.mastery m join aitutor.assessment_result_snapshots r on r.student_id=m.student_id and r.skill_id=m.skill_id join aitutor.assessment_sessions s on s.id=r.session_id where s.question_set_version like 'demo-kha-tp26:%'");
  }

  private DemoTeacherParentSeedRunner() {}

  public static void main(String[] args) throws Exception {
    if (args.length != 3) throw new IllegalArgumentException("Usage: <DryRun|Apply|CleanupDryRun|Cleanup> <seed.sql> <cleanup.sql>");
    String mode = args[0];
    if (!mode.equals("DryRun") && !mode.equals("Apply") && !mode.equals("CleanupDryRun") && !mode.equals("Cleanup")) {
      throw new IllegalArgumentException("Mode must be DryRun, Apply, CleanupDryRun, or Cleanup");
    }

    String host = requiredEnv("DB_HOST");
    String database = requiredEnv("DB_NAME");
    if (!host.toLowerCase(Locale.ROOT).contains("supabase.com") || !database.equals("postgres")) {
      throw new IllegalStateException("This dev seed is restricted to the approved Supabase postgres database.");
    }

    String sslMode = System.getenv().getOrDefault("DB_SSLMODE", "require");
    String url = "jdbc:postgresql://" + host + ":" + requiredEnv("DB_PORT") + "/" + database + "?sslmode=" + sslMode;
    String passwordHash = "";
    boolean cleanupMode = mode.startsWith("Cleanup");
    boolean dryRun = mode.endsWith("DryRun");
    if (!cleanupMode) {
      String demoPassword = requiredEnv("DEMO_KHA_TP26_PASSWORD");
      passwordHash = new BCryptPasswordEncoder(12).encode(demoPassword);
    }

    try (Connection connection = DriverManager.getConnection(url, requiredEnv("DB_USERNAME"), requiredEnv("DB_PASSWORD"))) {
      connection.setAutoCommit(false);
      try {
        Map<String, Long> before = counts(connection);
        String sqlPath = cleanupMode ? args[2] : args[1];
        String sql = Files.readString(Path.of(sqlPath));
        if (!cleanupMode) {
          if (!sql.contains(PASSWORD_TOKEN)) throw new IllegalStateException("Password marker missing from seed SQL.");
          sql = sql.replace(PASSWORD_TOKEN, passwordHash);
        }
        try (Statement statement = connection.createStatement()) {
          statement.execute(sql);
        }
        Map<String, Long> after = counts(connection);
        printCounts(mode, before, after);
        if (dryRun) {
          connection.rollback();
          System.out.println("Dry-run rolled back. PostgreSQL identity sequences may have gaps; no rows were retained.");
        } else {
          connection.commit();
          if (mode.equals("Apply")) System.out.println("Seed committed. Snapshot rows are immutable and intentionally retained by cleanup.");
          else System.out.println("Cleanup committed. Immutable assessment sessions, question attempts, snapshots, and their mastery rows remain.");
        }
      } catch (Exception error) {
        connection.rollback();
        throw error;
      }
    }
  }

  private static String requiredEnv(String key) {
    String value = System.getenv(key);
    if (value == null || value.isBlank()) throw new IllegalStateException("Required environment setting is missing: " + key);
    return value;
  }

  private static Map<String, Long> counts(Connection connection) throws SQLException {
    Map<String, Long> result = new LinkedHashMap<>();
    for (Map.Entry<String, String> item : COUNTS.entrySet()) {
      try (Statement statement = connection.createStatement(); ResultSet rows = statement.executeQuery(item.getValue())) {
        if (!rows.next()) throw new SQLException("A demo count query returned no row.");
        result.put(item.getKey(), rows.getLong(1));
      }
    }
    return result;
  }

  private static void printCounts(String mode, Map<String, Long> before, Map<String, Long> after) {
    System.out.println(mode + " row counts (before -> after; signed change):");
    for (String label : COUNTS.keySet()) {
      long first = before.get(label);
      long last = after.get(label);
      System.out.printf("  %s: %d -> %d (%+d)%n", label, first, last, last - first);
    }
  }
}
