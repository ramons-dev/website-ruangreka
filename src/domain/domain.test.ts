import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessModule,
  canAccessProject,
  filterAccessibleProjects,
  hasPermission,
} from './rbac.ts';
import {
  computeOpnameVariance,
  computeProjectFinancialSummary,
  computeStockBalances,
  computeWeightedProjectProgress,
  computeWorkDurationMinutes,
  getTotalStockForMaterial,
  canTransitionMaterialRequest,
  canTransitionProgressReport,
  validateAttendanceCheckIn,
} from './workflows.ts';
import type {
  AttendanceRecord,
  ExpenseRecord,
  InventoryTransaction,
  Project,
  ProjectTask,
  UserProfile,
} from './types.ts';

test('RBAC prevents workers from accessing finance or team management', () => {
  assert.equal(canAccessModule('worker', 'attendance'), true);
  assert.equal(canAccessModule('worker', 'finance'), false);
  assert.equal(canAccessModule('worker', 'team'), false);
  assert.equal(hasPermission('worker', 'approvals', 'approve'), false);
  assert.equal(hasPermission('project_manager', 'approvals', 'approve'), true);
});

test('Project-scoped access restricts supervisor to assigned projects while manager sees all', () => {
  const supervisor: UserProfile = {
    id: 5,
    uid: 'sup-1',
    email: 'budi@company.co.id',
    displayName: 'Budi',
    username: 'budi.sup',
    phone: '08123',
    avatarUrl: '',
    departmentId: 1,
    role: 'supervisor',
    status: 'active',
    onboarded: true,
  };
  const manager: UserProfile = { ...supervisor, id: 3, role: 'manager' };

  const projects: Project[] = [
    {
      id: 1,
      code: 'PRJ-01',
      name: 'Villa Kemang',
      clientName: 'Client A',
      location: 'Jakarta',
      category: 'construction',
      status: 'active',
      startDate: '2026-01-01',
      endDate: '2026-06-01',
      budgetPlanned: 100000000,
      progressPercent: 40,
      managerId: 2,
      memberIds: [5],
    },
    {
      id: 2,
      code: 'PRJ-02',
      name: 'Kantor Sudirman',
      clientName: 'Client B',
      location: 'Jakarta',
      category: 'interior',
      status: 'active',
      startDate: '2026-02-01',
      endDate: '2026-05-01',
      budgetPlanned: 200000000,
      progressPercent: 20,
      managerId: 2,
      memberIds: [6],
    },
  ];

  assert.equal(canAccessProject(supervisor, projects[0]), true);
  assert.equal(canAccessProject(supervisor, projects[1]), false);
  assert.equal(filterAccessibleProjects(supervisor, projects).length, 1);
  assert.equal(filterAccessibleProjects(manager, projects).length, 2);
});

test('Inventory stock balances compute strictly from approved ledger transactions', () => {
  const txs: InventoryTransaction[] = [
    {
      id: 1,
      materialId: 10,
      locationId: 1,
      targetLocationId: null,
      projectId: null,
      txType: 'IN',
      quantity: 100,
      referenceType: 'po',
      referenceId: 1,
      notes: 'Initial',
      status: 'approved',
      createdBy: 1,
      approvedBy: 1,
      createdAt: '2026-12-01',
    },
    {
      id: 2,
      materialId: 10,
      locationId: 1,
      targetLocationId: 2,
      projectId: 1,
      txType: 'TRANSFER',
      quantity: 30,
      referenceType: 'mr',
      referenceId: 1,
      notes: 'Send to site',
      status: 'approved',
      createdBy: 1,
      approvedBy: 1,
      createdAt: '2026-12-02',
    },
    {
      id: 3,
      materialId: 10,
      locationId: 2,
      targetLocationId: null,
      projectId: 1,
      txType: 'OUT',
      quantity: 12,
      referenceType: 'usage',
      referenceId: null,
      notes: 'Used',
      status: 'approved',
      createdBy: 1,
      approvedBy: 1,
      createdAt: '2026-12-03',
    },
    {
      id: 4,
      materialId: 10,
      locationId: 1,
      targetLocationId: null,
      projectId: null,
      txType: 'IN',
      quantity: 500,
      referenceType: 'draft',
      referenceId: null,
      notes: 'Unapproved should not count',
      status: 'pending',
      createdBy: 1,
      approvedBy: null,
      createdAt: '2026-12-04',
    },
  ];

  const balances = computeStockBalances(txs);
  assert.equal(balances.get('10:1'), 70);
  assert.equal(balances.get('10:2'), 18);
  assert.equal(getTotalStockForMaterial(txs, 10), 88);
  assert.equal(computeOpnameVariance(70, 67), -3);
});

test('Material request and progress report state machines enforce role authority', () => {
  assert.equal(canTransitionMaterialRequest('submitted', 'pm_approved', 'project_manager'), true);
  assert.equal(canTransitionMaterialRequest('submitted', 'pm_approved', 'worker'), false);
  assert.equal(canTransitionMaterialRequest('pm_approved', 'issued', 'logistics'), true);
  assert.equal(canTransitionMaterialRequest('issued', 'received', 'supervisor'), true);

  assert.equal(canTransitionProgressReport('submitted', 'approved', 'project_manager'), true);
  assert.equal(canTransitionProgressReport('submitted', 'approved', 'supervisor'), false);
});

test('Weighted project progress aggregates task weights accurately', () => {
  const tasks: ProjectTask[] = [
    {
      id: 1,
      projectId: 1,
      milestoneId: null,
      title: 'Fondasi',
      description: '',
      status: 'completed',
      priority: 'high',
      assigneeId: 5,
      dueDate: '2026-12-01',
      progressPercent: 100,
      weight: 40,
    },
    {
      id: 2,
      projectId: 1,
      milestoneId: null,
      title: 'Struktur',
      description: '',
      status: 'in_progress',
      priority: 'high',
      assigneeId: 5,
      dueDate: '2026-12-15',
      progressPercent: 50,
      weight: 60,
    },
  ];
  assert.equal(computeWeightedProjectProgress(tasks), 70);
});

test('Attendance duplicate check-in guard and duration calculation work correctly', () => {
  const records: AttendanceRecord[] = [
    {
      id: 1,
      profileId: 9,
      projectId: 1,
      workDate: '2026-12-11',
      checkInAt: '2026-12-11T08:00:00Z',
      checkOutAt: null,
      checkInLat: '-6.2',
      checkInLng: '106.8',
      checkOutLat: '',
      checkOutLng: '',
      method: 'gps',
      status: 'present',
      notes: '',
    },
  ];

  const dup = validateAttendanceCheckIn(records, 9, '2026-12-11');
  assert.equal(dup.valid, false);
  assert.equal(computeWorkDurationMinutes('2026-12-11T08:00:00Z', '2026-12-11T17:30:00Z'), 570);
});

test('Finance summary separates proposed, approved, and paid expenditures', () => {
  const expenses: ExpenseRecord[] = [
    {
      id: 1,
      expenseNumber: 'EXP-1',
      projectId: 1,
      category: 'material',
      description: 'Semen',
      vendorName: 'TB Jaya',
      amountPlanned: 5000000,
      amountPaid: 5000000,
      status: 'paid',
      requestedBy: 5,
      approvedBy: 7,
      createdAt: '2026-12-01',
    },
    {
      id: 2,
      expenseNumber: 'EXP-2',
      projectId: 1,
      category: 'labor',
      description: 'Upah',
      vendorName: 'Mandor',
      amountPlanned: 3000000,
      amountPaid: 0,
      status: 'approved',
      requestedBy: 5,
      approvedBy: 7,
      createdAt: '2026-12-02',
    },
    {
      id: 3,
      expenseNumber: 'EXP-3',
      projectId: 1,
      category: 'kasbon',
      description: 'Kasbon',
      vendorName: '',
      amountPlanned: 1000000,
      amountPaid: 0,
      status: 'proposed',
      requestedBy: 9,
      approvedBy: null,
      createdAt: '2026-12-03',
    },
  ];

  const summary = computeProjectFinancialSummary(20000000, expenses);
  assert.equal(summary.proposedAmount, 1000000);
  assert.equal(summary.approvedAmount, 8000000);
  assert.equal(summary.paidAmount, 5000000);
  assert.equal(summary.remainingBudget, 12000000);
  assert.equal(summary.utilizationPercent, 40);
});
