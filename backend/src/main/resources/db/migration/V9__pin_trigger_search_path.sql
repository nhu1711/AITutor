-- Trigger bodies from V1 use unqualified table names. Bind their runtime search path
-- without changing the already-applied V1 migration or its trigger definitions.
ALTER FUNCTION aitutor.sync_attempt_hint_count() SET search_path = aitutor, public;
ALTER FUNCTION aitutor.guard_hint_usage() SET search_path = aitutor, public;
ALTER FUNCTION aitutor.guard_assessment_hint_usage() SET search_path = aitutor, public;
ALTER FUNCTION aitutor.guard_assignment_content() SET search_path = aitutor, public;
ALTER FUNCTION aitutor.guard_assignment_teacher() SET search_path = aitutor, public;
