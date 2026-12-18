# AI Tutor agent guide

## Project map

`frontend/` is the React client, `backend/` is the Spring Boot API, `database/` holds future database artifacts, and `docs/` holds architecture notes. The app is mock-first in Phase 1: frontend MSW handlers serve catalog data and backend has an in-memory catalog service.

## Rules

Before editing, inspect the affected feature and read `.agent/rules/architecture.md`, `coding-standards.md`, plus the frontend or backend rule. Read `security.md`, `testing.md`, and `database.md` when applicable. The frontend-design skill applies to UI changes.

## Working agreement

1. Inspect existing structures and reuse components, templates, API clients, and types before creating alternatives.
2. Keep presentation components separate from API/query logic. Add frontend contracts in `types/` and Zod schemas in `schemas/`; never copy Java DTOs.
3. Put HTTP work in controllers, business decisions in services, persistence only in repositories, API contracts in DTOs, and mapping in mappers. Use `/api/v1`.
4. Add only necessary dependencies. Do not change SQL schema, add secrets, weaken security/CORS, disable type checking, or touch unrelated modules without need.
5. Validate inputs, use DTOs, never log credentials or student data, and do not treat frontend role guards as authorization.
6. Run the relevant frontend lint/typecheck/test/build or backend test/package command. Report changed files, commands and results, plus any limitation.

## Commands

Frontend: `npm install`, `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (from `frontend`). Backend: `mvn test`, `mvn package` (from `backend`, Java 17 required).

## Catemy Teacher/Parent work (Kha)

Before touching anything under `features/teacher`, `features/parent`, `features/teacher-parent` or `backend/.../modules/teacher`, read `docs/teacher-parent/HANDOFF.md` (ownership, branch workflow, hard limits) and `docs/teacher-parent/TEACHER_FLOW_GUIDE.md` (how Teacher, Student and Parent data connect). Key rules:

- Shared demo branch is `feat/supabase-database`; never `main`. Do not push, merge or deploy unless Kha asks.
- Student, Admin, Auth, AI Tutor and grading belong to Như: read only.
- No mock data, no API/DB/RBAC/business-rule changes without Kha's explicit approval.
- `TeacherOverviewPage` is the approved visual reference for the Teacher campus pages.
- Write replies to Kha in Vietnamese.
