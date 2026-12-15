# RUANG REKA — RBAC Permission Matrix

Implemented in `src/domain/rbac.ts` and enforced server-side in `server.ts` and `src/services/workspaceService.ts`.

| Role | Scope | Dashboard | Projects & Tasks | Attendance | Inventory & Opname | Progress | Approvals | Finance | Team & Audit |
|---|---|---|---|---|---|---|---|---|---|
| `owner` | Company-wide | Management | View / Create / Update | View / Approve | View / Export | View / Approve | Approve All | View / Approve | Manage / Audit |
| `super_admin` | System-wide | Management | Full | Full | Full | Full | Full | Full | Full + Invitations |
| `manager` | Company-wide | Management | View / Create / Update | View / Approve | View / Export | View / Approve | Approve | View / Approve | View Team |
| `project_manager` | Assigned Projects | PM | Create / Update / Delete Tasks | View / Approve | Request / Approve MR | View / Approve | Approve | View / Propose | View Project Team |
| `supervisor` | Assigned Projects | Field | View / Update Status | Own Check-in | Request Material | Create / Update | — | Propose Kasbon | — |
| `logistics` | Company-wide | Logistics | View | Own Check-in | Full Ledger & Opname | — | Issue MR | — | — |
| `finance` | Company-wide | Finance | View | Own Check-in | — | — | Approve Expense | Full Finance | — |
| `designer` | Assigned Projects | Design | View / Design Tasks | Own Check-in | — | — | — | — | — |
| `worker` | Assigned Projects | Worker | View / Update Own Tasks | Own Check-in | — | — | — | — | — |

## Security Boundary Rules
1. New Google accounts are **never** automatically granted Admin/Owner privileges (except the initial workspace bootstrap when `profiles` is empty).
2. Project data (`projects`, `tasks`, `progress_reports`, `material_requests`, `issues`, `documents`) is filtered server-side via `filterAccessibleProjects()` for project-scoped roles.
3. Sensitive modules (`finance`, `audit`, `team` invitations) return empty arrays or HTTP `403` to unauthorized roles.
