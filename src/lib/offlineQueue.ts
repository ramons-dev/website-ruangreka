export interface OfflineQueueItem {
  id: string;
  kind: 'attendance_checkin' | 'progress_report' | 'material_request';
  label: string;
  payload: Record<string, unknown>;
  createdAt: string;
  status: 'pending_sync' | 'failed';
  errorMessage?: string;
}

const STORAGE_KEY = 'ruang_reka_offline_queue_v1';

export function loadOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: OfflineQueueItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function enqueueOfflineItem(item: OfflineQueueItem): OfflineQueueItem[] {
  const current = loadOfflineQueue();
  const next = [item, ...current.filter((x) => x.id !== item.id)];
  saveOfflineQueue(next);
  return next;
}

export function removeOfflineItem(id: string): OfflineQueueItem[] {
  const current = loadOfflineQueue();
  const next = current.filter((x) => x.id !== id);
  saveOfflineQueue(next);
  return next;
}

export function markOfflineItemFailed(id: string, errorMessage: string): OfflineQueueItem[] {
  const current = loadOfflineQueue();
  const next = current.map((item) =>
    item.id === id ? { ...item, status: 'failed' as const, errorMessage } : item,
  );
  saveOfflineQueue(next);
  return next;
}
