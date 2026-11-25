# Database preparation

Phase 1 does not connect to PostgreSQL. Create a local database later with `createdb ai_tutor`, set the values in `backend/.env` (never commit it), remove the datasource exclusion, configure a JDBC URL, then enable Flyway after reviewed migrations exist. Put migrations in `migrations/` and development-only seed scripts in `seeds/`.
