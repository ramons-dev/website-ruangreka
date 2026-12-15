import type {
  AttendanceRecord,
  ExpenseRecord,
  InventoryTransaction,
  MaterialRequestStatus,
  ProgressReportStatus,
  ProjectTask,
  UserRole,
} from './types';

/**
 * Computes net stock balance per (materialId, locationId) solely from
 * approved inventory transactions. Draft/pending/rejected transactions
 * never affect live stock.
 */
export function computeStockBalances(
  transactions: InventoryTransaction[],
): Map<string, number> {
  const balances = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.status !== 'approved') continue;

    const key = `${tx.materialId}:${tx.locationId}`;
    const current = balances.get(key) ?? 0;

    if (tx.txType === 'IN') {
      balances.set(key, current + tx.quantity);
    } else if (tx.txType === 'OUT') {
      balances.set(key, current - tx.quantity);
    } else if (tx.txType === 'ADJUSTMENT') {
      balances.set(key, current + tx.quantity);
    } else if (tx.txType === 'TRANSFER') {
      balances.set(key, current - tx.quantity);
      if (tx.targetLocationId) {
        const targetKey = `${tx.materialId}:${tx.targetLocationId}`;
        balances.set(targetKey, (balances.get(targetKey) ?? 0) + tx.quantity);
      }
    }
  }

  return balances;
}

export function getTotalStockForMaterial(
  transactions: InventoryTransaction[],
  materialId: number,
  locationId?: number,
): number {
  const balances = computeStockBalances(transactions);
  if (locationId !== undefined) {
    return balances.get(`${materialId}:${locationId}`) ?? 0;
  }
  let total = 0;
  for (const [key, qty] of balances.entries()) {
    if (key.startsWith(`${materialId}:`)) {
      total += qty;
    }
  }
  return total;
}

export function computeOpnameVariance(systemQty: number, physicalQty: number): number {
  return physicalQty - systemQty;
}

export function canTransitionMaterialRequest(
  current: MaterialRequestStatus,
  next: MaterialRequestStatus,
  role: UserRole,
): boolean {
  const isPMOrAbove =
    role === 'project_manager' || role === 'manager' || role === 'owner' || role === 'super_admin';
  const isLogistics = role === 'logistics' || role === 'super_admin';
  const isField = role === 'supervisor' || role === 'project_manager' || role === 'super_admin';

  if (current === 'submitted') {
    if ((next === 'pm_approved' || next === 'rejected' || next === 'revision_required') && isPMOrAbove) {
      return true;
    }
  }
  if (current === 'pm_approved') {
    if ((next === 'logistics_verified' || next === 'issued' || next === 'rejected') && isLogistics) {
      return true;
    }
  }
  if (current === 'logistics_verified') {
    if (next === 'issued' && isLogistics) return true;
  }
  if (current === 'issued') {
    if (next === 'received' && isField) return true;
  }
  if (current === 'revision_required' && next === 'submitted' && isField) {
    return true;
  }
  return false;
}

export function canTransitionProgressReport(
  current: ProgressReportStatus,
  next: ProgressReportStatus,
  role: UserRole,
): boolean {
  const isReviewer =
    role === 'project_manager' || role === 'manager' || role === 'owner' || role === 'super_admin';
  const isAuthor = role === 'supervisor' || role === 'project_manager' || role === 'super_admin';

  if (current === 'draft' && next === 'submitted' && isAuthor) return true;
  if (current === 'revision_required' && next === 'submitted' && isAuthor) return true;
  if (current === 'submitted' && (next === 'approved' || next === 'revision_required') && isReviewer) {
    return true;
  }
  return false;
}

/**
 * Aggregates project progress using weighted task completion so isolated
 * daily report percentages never blindly overwrite project-wide progress.
 */
export function computeWeightedProjectProgress(tasks: ProjectTask[]): number {
  if (tasks.length === 0) return 0;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const task of tasks) {
    const w = Math.max(1, task.weight || 1);
    const pct = task.status === 'completed' ? 100 : Math.min(100, Math.max(0, task.progressPercent));
    weightedSum += pct * w;
    totalWeight += w;
  }

  return totalWeight === 0 ? 0 : Math.round(weightedSum / totalWeight);
}

export function validateAttendanceCheckIn(
  existingRecords: AttendanceRecord[],
  profileId: number,
  workDate: string,
): { valid: boolean; reason?: string } {
  const openSession = existingRecords.find(
    (rec) => rec.profileId === profileId && rec.workDate === workDate && !rec.checkOutAt,
  );
  if (openSession) {
    return {
      valid: false,
      reason: 'Sesi absensi hari ini masih aktif. Lakukan check-out terlebih dahulu.',
    };
  }
  return { valid: true };
}

export function computeWorkDurationMinutes(checkInIso: string, checkOutIso: string | null): number {
  if (!checkOutIso) return 0;
  const start = new Date(checkInIso).getTime();
  const end = new Date(checkOutIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / 60000);
}

export function computeProjectFinancialSummary(budgetPlanned: number, expenses: ExpenseRecord[]) {
  let proposedAmount = 0;
  let approvedAmount = 0;
  let paidAmount = 0;

  for (const exp of expenses) {
    if (exp.status === 'proposed') {
      proposedAmount += exp.amountPlanned;
    } else if (exp.status === 'approved') {
      approvedAmount += exp.amountPlanned;
    } else if (exp.status === 'paid') {
      approvedAmount += exp.amountPlanned;
      paidAmount += exp.amountPaid > 0 ? exp.amountPaid : exp.amountPlanned;
    }
  }

  const remainingBudget = budgetPlanned - approvedAmount;
  const utilizationPercent =
    budgetPlanned > 0 ? Math.min(999, Math.round((approvedAmount / budgetPlanned) * 100)) : 0;

  return {
    budgetPlanned,
    proposedAmount,
    approvedAmount,
    paidAmount,
    remainingBudget,
    utilizationPercent,
  };
}

export function formatCurrencyIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
