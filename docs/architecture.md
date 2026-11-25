# Architecture

The frontend is a React client using a typed API layer and TanStack Query. In mock mode, MSW intercepts REST requests; in real mode, the same client calls Spring Boot. The backend exposes a small versioned catalog API backed by an in-memory service, so it starts without PostgreSQL. The domain modules (`auth`, `user`, `curriculum`, `learning`, `practice`, `assessment`, `personalization`) grow as real use cases arrive.
