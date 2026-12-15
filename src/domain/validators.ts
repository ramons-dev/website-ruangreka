import { z } from 'zod';

export const USER_ROLES = [
  'owner',
  'super_admin',
  'manager',
  'project_manager',
  'supervisor',
  'logistics',
  'finance',
  'designer',
  'worker',
] as const;

export const onboardingSchema = z.object({
  displayName: z.string().trim().min(2, 'Nama tampilan minimal 2 karakter').max(80),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(32)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh huruf, angka, titik, underscore, atau strip'),
  phone: z.string().trim().min(8, 'Nomor telepon minimal 8 digit').max(20),
});

export const inviteUserSchema = z.object({
  email: z.string().trim().email('Format email tidak valid'),
  role: z.enum(USER_ROLES),
  departmentId: z.number().int().positive().nullable(),
});

export const createProjectSchema = z.object({
  code: z.string().trim().min(3).max(24),
  name: z.string().trim().min(3, 'Nama proyek minimal 3 karakter').max(120),
  clientName: z.string().trim().min(2, 'Nama klien wajib diisi').max(100),
  location: z.string().trim().min(3, 'Lokasi proyek wajib diisi').max(160),
  category: z.enum(['construction', 'renovation', 'architecture', 'interior']),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  budgetPlanned: z.number().int().nonnegative(),
});

export const createTaskSchema = z.object({
  projectId: z.number().int().positive(),
  title: z.string().trim().min(3, 'Judul tugas minimal 3 karakter').max(140),
  description: z.string().trim().max(1000).default(''),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  assigneeId: z.number().int().positive().nullable(),
  dueDate: z.string().min(8),
  weight: z.number().int().min(1).max(100).default(10),
});

export const checkInSchema = z.object({
  projectId: z.number().int().positive(),
  method: z.enum(['gps', 'qr', 'manual']),
  lat: z.string().max(40).default(''),
  lng: z.string().max(40).default(''),
  notes: z.string().max(300).default(''),
  idempotencyKey: z.string().min(6).max(80),
});

export const materialRequestSchema = z.object({
  projectId: z.number().int().positive(),
  materialId: z.number().int().positive(),
  quantity: z.number().int().positive('Jumlah harus lebih dari 0'),
  requiredDate: z.string().min(8),
  notes: z.string().trim().max(500).default(''),
  idempotencyKey: z.string().min(6).max(80),
});

export const progressReportSchema = z.object({
  projectId: z.number().int().positive(),
  taskId: z.number().int().positive().nullable(),
  reportDate: z.string().min(8),
  progressPercent: z.number().int().min(0).max(100),
  workerCount: z.number().int().min(0).max(500),
  weatherCondition: z.string().trim().min(2).max(40),
  workSummary: z.string().trim().min(5, 'Ringkasan pekerjaan wajib diisi').max(1200),
  materialUsageNote: z.string().trim().max(500).default(''),
  obstacles: z.string().trim().max(500).default(''),
  photoUrls: z.array(z.string().max(200000)).max(6).default([]),
  idempotencyKey: z.string().min(6).max(80),
});

export const createExpenseSchema = z.object({
  projectId: z.number().int().positive(),
  category: z.enum(['material', 'labor', 'equipment', 'kasbon', 'vendor', 'operational']),
  description: z.string().trim().min(3, 'Deskripsi pengeluaran wajib diisi').max(300),
  vendorName: z.string().trim().max(120).default(''),
  amountPlanned: z.number().int().positive('Nominal harus lebih dari 0'),
});

export const createIssueSchema = z.object({
  projectId: z.number().int().positive(),
  title: z.string().trim().min(3).max(140),
  category: z.enum(['technical', 'material', 'safety', 'schedule', 'weather']),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  description: z.string().trim().min(5).max(1000),
});
