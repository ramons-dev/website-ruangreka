# RUANG REKA — Database Schema (`src/db/schema.ts`)

All 22 tables reside in PostgreSQL `public` schema and are managed via Drizzle Kit (`src/db/drizzle.config.ts`).

## Table Inventory
1. **User & Organization:** `departments`, `profiles`, `user_invitations`
2. **Project Management:** `projects`, `project_members`, `project_milestones`, `tasks`
3. **Attendance:** `attendance_records`, `attendance_corrections`
4. **Inventory & Procurement:** `stock_locations`, `material_items`, `inventory_transactions`, `material_requests`, `stock_opname_sessions`, `stock_opname_items`
5. **Field Monitoring & Docs:** `progress_reports`, `project_issues`, `documents`
6. **Finance, Approvals & Audit:** `expenses`, `approval_logs`, `notifications`, `audit_logs`

## Integrity Guarantees
- **Ledger-Backed Stock:** `inventory_transactions` records `IN`, `OUT`, `TRANSFER`, and `ADJUSTMENT` movements. Stock balances are computed from approved ledger rows, never overwritten directly.
- **Idempotency:** `attendance_records.idempotency_key`, `material_requests.idempotency_key`, and `progress_reports.idempotency_key` carry `UNIQUE` constraints to prevent duplicate submissions during offline retries.
- **Cascades & Referential Integrity:** Child project entities (`project_members`, `project_milestones`, `tasks`, `stock_opname_items`) enforce foreign key references.
- **Financial Precision:** `projects.budget_planned`, `expenses.amount_planned`, and `expenses.amount_paid` use 64-bit `bigint` integers (IDR) to avoid floating-point rounding drift.
