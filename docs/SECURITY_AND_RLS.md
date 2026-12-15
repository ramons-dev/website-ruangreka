# RUANG REKA — Security & Access Control

## 1. Authentication & Invitation Model
- Users sign in via Google OAuth (Firebase Auth `signInWithPopup`).
- Non-Gmail Google Workspace accounts are fully supported (no `@gmail.com` filter).
- Every `/api/*` request sends `Authorization: Bearer <idToken>` and is cryptographically verified by `firebase-admin` (`adminAuth.verifyIdToken`).
- Backend `resolveOrOnboardUser()` enforces invitation-based access: uninvited users receive HTTP `403` and see `AccessDeniedView`.

## 2. Server-Side Authorization & Database Isolation
- Client-side UI hiding is never treated as a security boundary.
- `server.ts` and `src/services/workspaceService.ts` enforce:
  - Role capability checks (`hasPermission`, `canManageUsers`, `canAccessModule`).
  - Project-scoped membership filtering (`filterAccessibleProjects`).
  - Parameterized Drizzle ORM queries (preventing SQL injection).
  - Atomic database transactions (`db.transaction`) for inventory issuance and stock opname adjustments.
  - Sanitized error responses preventing database schema or credential leakage.

## 3. Secrets & Credentials
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` remain strictly server-side in `process.env` (documented in `.env.example` without secrets).
- Auth tokens are requested on demand via `user.getIdToken()` and never persisted in `localStorage`.
