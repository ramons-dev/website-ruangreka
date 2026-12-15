# RUANG REKA — Business Workflows

## 1. Attendance Workflow
```mermaid
flowchart LR
  Select[Select Project & GPS/QR] --> CheckIn[POST /api/attendance/check-in]
  CheckIn --> Validate{Active Open Session?}
  Validate -- Yes --> Reject409[HTTP 409 Prevent Duplicate]
  Validate -- No --> SaveIn[Record Timestamp + Coords]
  SaveIn --> CheckOut[POST /api/attendance/check-out]
  CheckOut --> Duration[Compute Work Duration]
  Duration -.->|Discrepancy| Correction[Submit Correction -> PM Approval]
```

## 2. Material Request Workflow
```mermaid
flowchart LR
  Sup[Supervisor Submits MR] --> PM[Project Manager Approves]
  PM --> Log[Logistics Verifies & Issues]
  Log -->|Atomic DB Transaction| Ledger[Write TRANSFER/OUT to Ledger]
  Ledger --> Rec[Supervisor Confirms Receipt]
```

## 3. Stock Opname Workflow
```mermaid
flowchart LR
  Open[Select Warehouse] --> Snapshot[Capture System Ledger Qty]
  Snapshot --> Count[Enter Physical Count]
  Count --> Var[Compute Variance = Physical - System]
  Var --> Submit[Submit Session]
  Submit --> Approve[Approver Reviews]
  Approve -->|Atomic DB Transaction| Adj[Write ADJUSTMENT Ledger Rows]
```

## 4. Progress Reporting & Approval Workflow
```mermaid
flowchart LR
  Field[Supervisor Logs Progress + Photos] --> Submit[Submit Report]
  Submit --> Review{PM / Manager Review}
  Review -- Approve --> Approved[Status: Approved + Audit Log]
  Review -- Request Revision --> Revision[Status: Revision Required + Notification]
```
