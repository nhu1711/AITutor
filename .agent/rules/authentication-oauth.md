# Authentication and OAuth best practices

## Required practices

- Preserve working local authentication and Admin MFA when adding an identity provider.
- Keep OAuth client secrets server-side in ignored environment files only. Never expose them through frontend variables, API responses, logs, tests, screenshots, or documentation examples.
- Use Spring Security OAuth2/OIDC client support for authorization-code flow, state, nonce, issuer, audience, signature, and expiry validation. Do not implement ID-token validation manually.
- Treat the provider subject (`sub`), not email, as the permanent external identity key.
- Require a verified provider email before creating or associating an account.
- Keep pending OAuth registration state server-side, hashed, expiring, single-use, and bound to the authenticated browser session.
- Use the existing HttpOnly server-side session after OAuth completion. Do not introduce browser JWT/localStorage tokens.
- Enforce role and account-status decisions in backend services; frontend guards are UX only.
- Keep provider access/refresh tokens out of storage unless the product genuinely needs a provider API.
- Apply CSRF protection to state-changing OAuth-completion APIs and rotate/migrate sessions after authentication.

## Frequent mistakes to avoid

- Do not auto-create or auto-link an ADMIN identity through OAuth.
- Do not accept a role, email, provider subject, or `email_verified` value supplied by the browser.
- Do not create duplicate users when a provider email matches an existing account; follow the approved business rule explicitly and record the immutable provider identity.
- Do not make OAuth mandatory for local login or let missing OAuth credentials prevent local-auth test profiles from starting.
- Do not let an unlink operation remove the user’s final available sign-in method.
- Do not use a wide CORS policy or disable CSRF to make OAuth debugging easier.
- Do not declare a flow complete from compilation alone; verify migrations, regression tests, frontend build, and a real provider callback when credentials are available.
- Do not leave manually entered secrets or test credentials in `.env.example`, committed files, terminal output, or test fixtures.
