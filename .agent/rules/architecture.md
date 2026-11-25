# Architecture rules

- Keep feature ownership in `features/<feature>` and cross-feature building blocks in `components`, `api`, `types`, `schemas`, or `utils`.
- Pages compose templates, feature components, and hooks; they do not embed catalog fixtures or transport details.
- API endpoints are versioned below `/api/v1`; changing a contract requires its frontend type, Zod schema, handler, and test to be updated together.
- Prefer a small vertical slice over empty folders or speculative abstractions.
