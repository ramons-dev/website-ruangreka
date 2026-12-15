# RUANG REKA — API & Service Design

All `/api/*` endpoints (except `/api/health`) require `Authorization: Bearer <Firebase ID Token>` verified via `requireAuth` (`src/middleware/auth.ts`).

| Endpoint | Method | Roles Allowed | Purpose |
|---|---|---|---|
| `/api/workspace` | GET | All active invited users | Fetch role- & project-scoped workspace state |
| `/api/onboarding` | POST | Authenticated invited user | Complete profile onboarding (`onboardingSchema`) |
| `/api/seed-workspace` | POST | `owner`, `super_admin` | Load initial operational projects & materials into DB |
| `/api/invitations` | POST | `owner`, `super_admin` | Invite Google account with assigned role & department |
| `/api/users/:id/role` | PATCH | `owner`, `super_admin` | Update role/status + record before/after audit log |
| `/api/projects` | POST | `owner`, `super_admin`, `manager`, `project_manager` | Create project & assign creator |
| `/api/tasks` | POST | PM & above, Designer | Create task & recalculate weighted project progress |
| `/api/tasks/:id` | PATCH | Task updaters | Transition task status & update weighted project progress |
| `/api/attendance/check-in` | POST | All active users | Record GPS/QR check-in (idempotent + anti-duplicate) |
| `/api/attendance/check-out` | POST | Session owner | Close active attendance session |
| `/api/attendance/corrections` | POST | All active users | Submit attendance correction request |
| `/api/attendance/corrections/:id` | PATCH | `owner`, `super_admin`, `manager`, `project_manager` | Approve or reject attendance correction |
| `/api/inventory/transactions` | POST | `logistics`, `super_admin`, `owner` | Write `IN`/`OUT`/`TRANSFER` ledger entry (checks balance) |
| `/api/material-requests` | POST | Field & Office users | Submit idempotent material request |
| `/api/material-requests/:id/transition` | PATCH | PM / Logistics / Supervisor | Multi-step MR state machine + atomic stock transfer |
| `/api/stock-opname` | POST | Inventory roles | Submit physical count session with system variance |
| `/api/stock-opname/:id/approve` | POST | PM / Manager / Owner / Logistics | Approve opname & write atomic `ADJUSTMENT` ledger rows |
| `/api/progress-reports` | POST | `supervisor`, PM & above | Submit daily report with compressed photos |
| `/api/progress-reports/:id/review` | PATCH | PM / Manager / Owner | Approve or request revision + notify author |
| `/api/expenses` | POST | Finance / PM / Supervisor / Owner | Propose expense or kasbon |
| `/api/expenses/:id/status` | PATCH | `finance`, `manager`, `owner`, `super_admin` | Approve, pay, or reject expense |
| `/api/issues` & `/:id` | POST / PATCH | Project members | Report and resolve field issues |
| `/api/documents` | POST | Project members | Archive versioned drawing / RAB / contract |
| `/api/notifications/read-all` | PATCH | Recipient | Mark user notifications as read |
