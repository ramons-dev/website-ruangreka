# RUANG REKA — Database Relationships (ERD)

```mermaid
erDiagram
  departments ||--o{ profiles : employs
  departments ||--o{ user_invitations : targets
  profiles ||--o{ project_members : joins
  projects ||--o{ project_members : includes
  projects ||--o{ project_milestones : defines
  projects ||--o{ tasks : contains
  project_milestones ||--o{ tasks : groups
  profiles ||--o{ tasks : assigned_to
  projects ||--o{ attendance_records : tracks
  profiles ||--o{ attendance_records : clocks
  attendance_records ||--o{ attendance_corrections : requests
  projects ||--o{ stock_locations : hosts
  material_items ||--o{ inventory_transactions : moves
  stock_locations ||--o{ inventory_transactions : sources
  projects ||--o{ material_requests : needs
  material_items ||--o{ material_requests : specifies
  stock_locations ||--o{ stock_opname_sessions : audits
  stock_opname_sessions ||--o{ stock_opname_items : details
  projects ||--o{ progress_reports : documents
  projects ||--o{ project_issues : logs
  projects ||--o{ documents : archives
  projects ||--o{ expenses : incurs
  profiles ||--o{ notifications : receives
  profiles ||--o{ audit_logs : triggers
```
