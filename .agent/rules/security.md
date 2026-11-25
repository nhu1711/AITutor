# Security rules

- Never commit or log credentials, tokens, passwords, or real student information.
- Validate untrusted input on the server; never trust roles supplied by a browser.
- Use DTOs, parameterized persistence later, and restrictive environment-specific CORS; production must not allow every origin.
- Avoid `dangerouslySetInnerHTML` for untrusted content, injection-prone patterns, and insecure deserialization.
- Sensitive endpoints require backend role checks and rate limiting in later phases. Review dependencies before adding them.
- Media uploads must validate type, size, and authorization before storage. Mock accounts/data are development-only.
