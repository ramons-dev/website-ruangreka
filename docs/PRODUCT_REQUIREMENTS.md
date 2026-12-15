# RUANG REKA — Product Requirements Document

## 1. Product Identity
- **Product Name:** RUANG REKA
- **Category:** Project & Workspace Management System
- **Tagline:** *One Workspace. Every Progress.*
- **Target Industries:** Construction, Renovation, Architecture, Interior Design, Design & Build.

## 2. Core Operational Problems Solved
1. **Fragmented Project Monitoring:** Consolidates active projects, weighted task progress, milestones, and field issues into one role-based dashboard.
2. **Decentralized Attendance:** Captures project-scoped check-in/check-out timestamps with optional GPS snapshots, QR attendance mode, and formal correction approvals.
3. **Unstructured Field Reporting:** Standardizes daily progress reports with worker headcount, weather, material usage notes, photo uploads, and PM approval loops.
4. **Inaccurate Material Stock:** Computes balances strictly from an immutable transaction ledger (`IN`, `OUT`, `TRANSFER`, `ADJUSTMENT`) across Central Warehouse and Project Sites.
5. **Informal Material Approvals:** Enforces multi-step Material Requests (`Submitted -> PM Approved -> Logistics Issued -> Site Received`).
6. **Disconnected Finances:** Separates planned project budgets (RAB), proposed expenses/kasbon, approved commitments, and paid disbursements.
7. **Missing Accountability:** Logs critical mutations (role updates, approvals, stock adjustments, expense payments) in `audit_logs`.

## 3. Target User Roles
1. `owner` (Owner / Director)
2. `super_admin` (Super Admin)
3. `manager` (Manager)
4. `project_manager` (Project Manager)
5. `supervisor` (Pengawas Lapangan)
6. `logistics` (Logistik)
7. `finance` (Finance)
8. `designer` (Desainer)
9. `worker` (Tukang / Pekerja)
