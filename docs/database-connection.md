# Local PostgreSQL connection

The default Spring profile is `mock`, so `mvn spring-boot:run` does not require PostgreSQL. The ignored `backend/.env` file is imported as a Spring properties file for local development; never put it in source control.

To start against local PostgreSQL, set the database profile:

```cmd
set "SPRING_PROFILES_ACTIVE=database"
mvn spring-boot:run
```

JPA is configured with `ddl-auto=validate`, which never creates or updates tables. Flyway is deliberately disabled because the repository has no reviewed migrations or existing schema file to baseline. Enable it only in a separately approved migration task.

Run the opt-in, read-only connection test with:

```cmd
set "DB_CONNECTION_TEST=true"
mvn -Dtest=DatabaseConnectionTest test
```

The test connects to the configured database and checks its product name; it does not execute DDL or mutate data.
