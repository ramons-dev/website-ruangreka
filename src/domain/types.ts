export type UserRole =
  | 'owner'
  | 'super_admin'
  | 'manager'
  | 'project_manager'
  | 'supervisor'
  | 'logistics'
  | 'finance'
  | 'designer'
  | 'worker';

export type AccountStatus = 'invited' | 'active' | 'suspended' | 'deactivated';

export type AppModule =
  | 'dashboard'
  | 'projects'
  | 'tasks'
  | 'attendance'
  | 'inventory'
  | 'progress'
  | 'approvals'
  | 'finance'
  | 'documents'
  | 'issues'
  | 'team'
  | 'reports'
  | 'notifications'
  | 'audit'
  | 'profile';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'update'
  | 'delete'
  | 'approve'
  | 'export'
  | 'manage';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed' | 'blocked';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type MaterialRequestStatus =
  | 'submitted'
  | 'pm_approved'
  | 'logistics_verified'
  | 'issued'
  | 'received'
  | 'rejected'
  | 'revision_required';

export type ProgressReportStatus = 'draft' | 'submitted' | 'approved' | 'revision_required';
export type ExpenseStatus = 'proposed' | 'approved' | 'paid' | 'rejected';
export type OpnameStatus = 'draft' | 'submitted' | 'approved' | 'rejected';
export type TransactionType = 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT';

export interface Department {
  id: number;
  code: string;
  name: string;
  description: string;
}

export interface UserProfile {
  id: number;
  uid: string | null;
  email: string;
  displayName: string;
  username: string;
  phone: string;
  avatarUrl: string;
  departmentId: number | null;
  departmentName?: string;
  role: UserRole;
  status: AccountStatus;
  onboarded: boolean;
}

export interface UserInvitation {
  id: number;
  email: string;
  role: UserRole;
  departmentId: number | null;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
}

export interface Project {
  id: number;
  code: string;
  name: string;
  clientName: string;
  location: string;
  category: 'construction' | 'renovation' | 'architecture' | 'interior';
  status: 'planning' | 'active' | 'on_hold' | 'completed';
  startDate: string;
  endDate: string;
  budgetPlanned: number;
  progressPercent: number;
  managerId: number | null;
  memberIds: number[];
}

export interface ProjectTask {
  id: number;
  projectId: number;
  milestoneId: number | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: number | null;
  dueDate: string;
  progressPercent: number;
  weight: number;
}

export interface AttendanceRecord {
  id: number;
  profileId: number;
  projectId: number;
  workDate: string;
  checkInAt: string;
  checkOutAt: string | null;
  checkInLat: string;
  checkInLng: string;
  checkOutLat: string;
  checkOutLng: string;
  method: 'gps' | 'qr' | 'manual';
  status: 'present' | 'late' | 'half_day' | 'leave';
  notes: string;
  idempotencyKey?: string;
  syncStatus?: 'synced' | 'pending_sync' | 'failed';
}

export interface AttendanceCorrection {
  id: number;
  attendanceId: number;
  profileId: number;
  requestedCheckIn: string;
  requestedCheckOut: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: number | null;
  reviewNote: string;
  createdAt: string;
}

export interface StockLocation {
  id: number;
  name: string;
  type: 'central_warehouse' | 'project_site';
  projectId: number | null;
  address: string;
}

export interface MaterialItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  minStock: number;
  unitCost: number;
}

export interface InventoryTransaction {
  id: number;
  materialId: number;
  locationId: number;
  targetLocationId: number | null;
  projectId: number | null;
  txType: TransactionType;
  quantity: number;
  referenceType: string;
  referenceId: number | null;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  createdBy: number | null;
  approvedBy: number | null;
  createdAt: string;
}

export interface MaterialRequest {
  id: number;
  requestNumber: string;
  projectId: number;
  requesterId: number;
  materialId: number;
  quantity: number;
  unit: string;
  requiredDate: string;
  notes: string;
  status: MaterialRequestStatus;
  pmApprovedBy: number | null;
  logisticsBy: number | null;
  createdAt: string;
  idempotencyKey?: string;
}

export interface StockOpnameItem {
  id: number;
  materialId: number;
  systemQty: number;
  physicalQty: number;
  varianceQty: number;
  notes: string;
}

export interface StockOpnameSession {
  id: number;
  sessionCode: string;
  locationId: number;
  conductedBy: number;
  status: OpnameStatus;
  notes: string;
  reviewedBy: number | null;
  createdAt: string;
  items: StockOpnameItem[];
}

export interface ProgressReport {
  id: number;
  projectId: number;
  taskId: number | null;
  authorId: number;
  reportDate: string;
  progressPercent: number;
  workerCount: number;
  weatherCondition: string;
  workSummary: string;
  materialUsageNote: string;
  obstacles: string;
  photoUrls: string[];
  status: ProgressReportStatus;
  reviewedBy: number | null;
  reviewNote: string;
  createdAt: string;
  idempotencyKey?: string;
}

export interface ProjectIssue {
  id: number;
  projectId: number;
  reportedBy: number;
  assigneeId: number | null;
  title: string;
  category: 'technical' | 'material' | 'safety' | 'schedule' | 'weather';
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'investigating' | 'resolved' | 'closed';
  description: string;
  resolutionNote: string;
  createdAt: string;
}

export interface ProjectDocument {
  id: number;
  projectId: number;
  title: string;
  docType: 'drawing' | 'floorplan' | 'contract' | 'rab' | 'invoice' | 'technical';
  version: string;
  fileUrl: string;
  fileSizeKb: number;
  uploadedBy: number | null;
  notes: string;
  createdAt: string;
}

export interface ExpenseRecord {
  id: number;
  expenseNumber: string;
  projectId: number;
  category: 'material' | 'labor' | 'equipment' | 'kasbon' | 'vendor' | 'operational';
  description: string;
  vendorName: string;
  amountPlanned: number;
  amountPaid: number;
  status: ExpenseStatus;
  requestedBy: number | null;
  approvedBy: number | null;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  recipientId: number;
  type: string;
  title: string;
  message: string;
  entityType: string;
  entityId: number | null;
  actionPath: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actorId: number | null;
  actorName?: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface WorkspaceState {
  currentUser: UserProfile;
  departments: Department[];
  profiles: UserProfile[];
  invitations: UserInvitation[];
  projects: Project[];
  tasks: ProjectTask[];
  attendanceRecords: AttendanceRecord[];
  attendanceCorrections: AttendanceCorrection[];
  stockLocations: StockLocation[];
  materialItems: MaterialItem[];
  inventoryTransactions: InventoryTransaction[];
  materialRequests: MaterialRequest[];
  stockOpnameSessions: StockOpnameSession[];
  progressReports: ProgressReport[];
  issues: ProjectIssue[];
  documents: ProjectDocument[];
  expenses: ExpenseRecord[];
  notifications: NotificationItem[];
  auditLogs: AuditLogEntry[];
}
