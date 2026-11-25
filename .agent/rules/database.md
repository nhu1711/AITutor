# Database rules

- Phase 1 must start without PostgreSQL and must not edit existing schemas without explicit approval.
- Future migrations are ordered, reversible where practical, reviewed, and run by Flyway—not from application startup ad hoc SQL.
- Keep local credentials in ignored environment files; use least-privilege database users.
