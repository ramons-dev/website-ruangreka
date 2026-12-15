import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const departments = pgTable('departments', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  username: text('username').default(''),
  phone: text('phone').default(''),
  avatarUrl: text('avatar_url').default(''),
  departmentId: integer('department_id').references(() => departments.id),
  role: text('role').notNull().default('worker'),
  status: text('status').notNull().default('invited'),
  onboarded: boolean('onboarded').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userInvitations = pgTable('user_invitations', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  role: text('role').notNull().default('worker'),
  departmentId: integer('department_id').references(() => departments.id),
  invitedBy: integer('invited_by').references(() => profiles.id),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  acceptedAt: timestamp('accepted_at'),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  clientName: text('client_name').notNull(),
  location: text('location').notNull(),
  category: text('category').notNull().default('construction'),
  status: text('status').notNull().default('active'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  budgetPlanned: bigint('budget_planned', { mode: 'number' }).notNull().default(0),
  progressPercent: integer('progress_percent').notNull().default(0),
  managerId: integer('manager_id').references(() => profiles.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projectMembers = pgTable('project_members', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  profileId: integer('profile_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  projectRole: text('project_role').notNull().default('member'),
  assignedAt: timestamp('assigned_at').defaultNow().notNull(),
});

export const projectMilestones = pgTable('project_milestones', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('pending'),
  weightPercent: integer('weight_percent').notNull().default(25),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  milestoneId: integer('milestone_id').references(() => projectMilestones.id),
  title: text('title').notNull(),
  description: text('description').default(''),
  status: text('status').notNull().default('todo'),
  priority: text('priority').notNull().default('medium'),
  assigneeId: integer('assignee_id').references(() => profiles.id),
  dueDate: text('due_date').notNull(),
  progressPercent: integer('progress_percent').notNull().default(0),
  weight: integer('weight').notNull().default(1),
  createdBy: integer('created_by').references(() => profiles.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id')
    .references(() => profiles.id)
    .notNull(),
  projectId: integer('project_id')
    .references(() => projects.id)
    .notNull(),
  workDate: text('work_date').notNull(),
  checkInAt: timestamp('check_in_at').notNull(),
  checkOutAt: timestamp('check_out_at'),
  checkInLat: text('check_in_lat').default(''),
  checkInLng: text('check_in_lng').default(''),
  checkOutLat: text('check_out_lat').default(''),
  checkOutLng: text('check_out_lng').default(''),
  method: text('method').notNull().default('gps'),
  status: text('status').notNull().default('present'),
  notes: text('notes').default(''),
  idempotencyKey: text('idempotency_key').unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceCorrections = pgTable('attendance_corrections', {
  id: serial('id').primaryKey(),
  attendanceId: integer('attendance_id')
    .references(() => attendanceRecords.id, { onDelete: 'cascade' })
    .notNull(),
  profileId: integer('profile_id')
    .references(() => profiles.id)
    .notNull(),
  requestedCheckIn: text('requested_check_in').notNull(),
  requestedCheckOut: text('requested_check_out').default(''),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('pending'),
  reviewedBy: integer('reviewed_by').references(() => profiles.id),
  reviewedAt: timestamp('reviewed_at'),
  reviewNote: text('review_note').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stockLocations = pgTable('stock_locations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull().default('central_warehouse'),
  projectId: integer('project_id').references(() => projects.id),
  address: text('address').default(''),
});

export const materialItems = pgTable('material_items', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  unit: text('unit').notNull(),
  minStock: integer('min_stock').notNull().default(10),
  unitCost: integer('unit_cost').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventoryTransactions = pgTable('inventory_transactions', {
  id: serial('id').primaryKey(),
  materialId: integer('material_id')
    .references(() => materialItems.id)
    .notNull(),
  locationId: integer('location_id')
    .references(() => stockLocations.id)
    .notNull(),
  targetLocationId: integer('target_location_id').references(() => stockLocations.id),
  projectId: integer('project_id').references(() => projects.id),
  txType: text('tx_type').notNull(), // IN | OUT | TRANSFER | ADJUSTMENT
  quantity: integer('quantity').notNull(),
  referenceType: text('reference_type').default('manual'),
  referenceId: integer('reference_id'),
  notes: text('notes').default(''),
  status: text('status').notNull().default('approved'),
  createdBy: integer('created_by').references(() => profiles.id),
  approvedBy: integer('approved_by').references(() => profiles.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const materialRequests = pgTable('material_requests', {
  id: serial('id').primaryKey(),
  requestNumber: text('request_number').notNull().unique(),
  projectId: integer('project_id')
    .references(() => projects.id)
    .notNull(),
  requesterId: integer('requester_id')
    .references(() => profiles.id)
    .notNull(),
  materialId: integer('material_id')
    .references(() => materialItems.id)
    .notNull(),
  quantity: integer('quantity').notNull(),
  unit: text('unit').notNull(),
  requiredDate: text('required_date').notNull(),
  notes: text('notes').default(''),
  status: text('status').notNull().default('submitted'),
  pmApprovedBy: integer('pm_approved_by').references(() => profiles.id),
  pmApprovedAt: timestamp('pm_approved_at'),
  logisticsBy: integer('logistics_by').references(() => profiles.id),
  issuedAt: timestamp('issued_at'),
  receivedAt: timestamp('received_at'),
  idempotencyKey: text('idempotency_key').unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stockOpnameSessions = pgTable('stock_opname_sessions', {
  id: serial('id').primaryKey(),
  sessionCode: text('session_code').notNull().unique(),
  locationId: integer('location_id')
    .references(() => stockLocations.id)
    .notNull(),
  conductedBy: integer('conducted_by')
    .references(() => profiles.id)
    .notNull(),
  status: text('status').notNull().default('draft'),
  notes: text('notes').default(''),
  reviewedBy: integer('reviewed_by').references(() => profiles.id),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stockOpnameItems = pgTable('stock_opname_items', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => stockOpnameSessions.id, { onDelete: 'cascade' })
    .notNull(),
  materialId: integer('material_id')
    .references(() => materialItems.id)
    .notNull(),
  systemQty: integer('system_qty').notNull(),
  physicalQty: integer('physical_qty').notNull(),
  varianceQty: integer('variance_qty').notNull(),
  notes: text('notes').default(''),
});

export const progressReports = pgTable('progress_reports', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id)
    .notNull(),
  taskId: integer('task_id').references(() => tasks.id),
  authorId: integer('author_id')
    .references(() => profiles.id)
    .notNull(),
  reportDate: text('report_date').notNull(),
  progressPercent: integer('progress_percent').notNull(),
  workerCount: integer('worker_count').notNull().default(0),
  weatherCondition: text('weather_condition').default('Cerah'),
  workSummary: text('work_summary').notNull(),
  materialUsageNote: text('material_usage_note').default(''),
  obstacles: text('obstacles').default(''),
  photoUrls: jsonb('photo_urls').$type<string[]>().notNull().default([]),
  status: text('status').notNull().default('submitted'),
  reviewedBy: integer('reviewed_by').references(() => profiles.id),
  reviewedAt: timestamp('reviewed_at'),
  reviewNote: text('review_note').default(''),
  idempotencyKey: text('idempotency_key').unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projectIssues = pgTable('project_issues', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id)
    .notNull(),
  reportedBy: integer('reported_by')
    .references(() => profiles.id)
    .notNull(),
  assigneeId: integer('assignee_id').references(() => profiles.id),
  title: text('title').notNull(),
  category: text('category').notNull().default('technical'),
  priority: text('priority').notNull().default('medium'),
  status: text('status').notNull().default('open'),
  description: text('description').notNull(),
  resolutionNote: text('resolution_note').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id)
    .notNull(),
  title: text('title').notNull(),
  docType: text('doc_type').notNull().default('drawing'),
  version: text('version').notNull().default('v1.0'),
  fileUrl: text('file_url').notNull(),
  fileSizeKb: integer('file_size_kb').notNull().default(0),
  uploadedBy: integer('uploaded_by').references(() => profiles.id),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  expenseNumber: text('expense_number').notNull().unique(),
  projectId: integer('project_id')
    .references(() => projects.id)
    .notNull(),
  category: text('category').notNull().default('material'),
  description: text('description').notNull(),
  vendorName: text('vendor_name').default(''),
  amountPlanned: bigint('amount_planned', { mode: 'number' }).notNull().default(0),
  amountPaid: bigint('amount_paid', { mode: 'number' }).notNull().default(0),
  status: text('status').notNull().default('proposed'),
  requestedBy: integer('requested_by').references(() => profiles.id),
  approvedBy: integer('approved_by').references(() => profiles.id),
  approvedAt: timestamp('approved_at'),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const approvalLogs = pgTable('approval_logs', {
  id: serial('id').primaryKey(),
  entityType: text('entity_type').notNull(),
  entityId: integer('entity_id').notNull(),
  action: text('action').notNull(),
  actorId: integer('actor_id').references(() => profiles.id),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  recipientId: integer('recipient_id')
    .references(() => profiles.id)
    .notNull(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  entityType: text('entity_type').default(''),
  entityId: integer('entity_id'),
  actionPath: text('action_path').default('/dashboard'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorId: integer('actor_id').references(() => profiles.id),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  summary: text('summary').notNull(),
  beforeData: jsonb('before_data'),
  afterData: jsonb('after_data'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profilesRelations = relations(profiles, ({ one }) => ({
  department: one(departments, {
    fields: [profiles.departmentId],
    references: [departments.id],
  }),
}));
