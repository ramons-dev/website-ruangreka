# RUANG REKA — Technical Architecture

## 1. Actual Implemented Stack
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4 (`src/`), Lucide React icons.
- **Backend API & SSR/Static Server:** Express (`server.ts`) running via `tsx` on port `3000`, mounting Vite middleware in development and `dist/` static assets in production.
- **Database & ORM:** Cloud SQL for PostgreSQL accessed through Drizzle ORM (`drizzle-orm/node-postgres`) and `pg.Pool` configured via structured `SQL_*` parameters (`src/db/index.ts`).
- **Authentication:** Google OAuth via Firebase Authentication (`src/lib/firebase.ts`) with server-side ID token cryptographic verification via `firebase-admin` (`src/lib/firebase-admin.ts`, `src/middleware/auth.ts`).
- **Validation & Pure Domain Layer:** Zod schemas (`src/domain/validators.ts`), RBAC matrix (`src/domain/rbac.ts`), and pure workflow state machines (`src/domain/workflows.ts`).

> **Architectural Alignment Note:** While the initial concept document references Next.js App Router and Supabase, the live application implements the identical relational PostgreSQL data model, invitation-based Google OAuth, and server-side RBAC boundaries on Express + Cloud SQL PostgreSQL + Firebase Auth for full compatibility with the runtime environment.

## 2. System Architecture Diagram

```mermaid
flowchart TB
  Client[Mobile & Desktop Browser SPA]
  Offline[Local Offline Queue\nlocalStorage + Idempotency Keys]
  FirebaseAuth[Firebase Auth\nGoogle OAuth Popup]
  Express[Express Server :3000\nserver.ts]
  AuthMW[requireAuth Middleware\nadminAuth.verifyIdToken]
  RBAC[Domain RBAC & Validators\nsrc/domain/*]
  Service[Workspace Service\nsrc/services/workspaceService.ts]
  PG[(Cloud SQL PostgreSQL\n22 Relational Tables)]

  Client --> Offline
  Client -->|Google Sign-In| FirebaseAuth
  Client -->|Bearer ID Token + JSON| Express
  Express --> AuthMW
  AuthMW --> RBAC
  RBAC --> Service
  Service -->|Drizzle ORM / pg.Pool| PG
```

## 3. Code Organization
- `src/domain/`: Framework-agnostic types, RBAC rules, workflow state machines, Zod validators, and `node:test` unit tests.
- `src/db/`: Drizzle PostgreSQL schema (`schema.ts`), migration config (`drizzle.config.ts`), and connection pool (`index.ts`).
- `src/services/`: Database queries, transactional mutations, and deterministic sample data.
- `src/middleware/`: Express authentication guard.
- `src/features/`: Modular domain UI views (`dashboard`, `projects`, `attendance`, `inventory`, `progress`, `approvals`, `finance`, `operations`).
