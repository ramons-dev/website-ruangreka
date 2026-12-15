# RUANG REKA — Changelog

## v1.0.0 (2026-12-11)
- Provisioned Cloud SQL PostgreSQL (`asia-southeast1`) with 22 relational tables via Drizzle ORM (`src/db/schema.ts`).
- Configured Google OAuth via Firebase Auth (`src/lib/firebase.ts`) with server-side `firebase-admin` verification (`src/middleware/auth.ts`) and invitation-based onboarding.
- Implemented pure domain logic & `node:test` suite (`src/domain/*`) for RBAC, ledger stock balances, state machines, attendance validation, and budget vs actual math.
- Built Express API (`server.ts`, `src/services/workspaceService.ts`) with atomic DB transactions and audit logging.
- Built mobile-first Ruang Reka workspace UI across Dashboard, Projects/Kanban, Attendance, Inventory/Stock Opname, Progress Monitoring, Unified Approvals, Finance, Documents, Issues, Team/RBAC, Reports CSV Export, Notifications, Audit Logs, and Offline Sync Queue.
- Authored technical documentation suite under `/docs`.
