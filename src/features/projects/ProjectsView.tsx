import React, { useState } from 'react';
import { ArrowLeft, Briefcase, Plus, Search } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { hasPermission } from '../../domain/rbac';
import { computeProjectFinancialSummary, formatCurrencyIDR } from '../../domain/workflows';
import type { TaskPriority, TaskStatus } from '../../domain/types';
import {
  EmptyState,
  ErrorBanner,
  MetaLine,
  ModalDialog,
  PrimaryButton,
  SafeImage,
  SecondaryButton,
  SectionHeader,
  StatusText,
  SurfaceCard,
} from '../../components/ui/Primitives';

export function ProjectsView({ initialTab }: { initialTab?: 'tasks' }) {
  const {
    state,
    selectedProjectId,
    setSelectedProjectId,
    createProject,
    createTask,
    updateTaskStatus,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [projectTab, setProjectTab] = useState<
    'overview' | 'tasks' | 'progress' | 'materials' | 'finance' | 'documents' | 'issues'
  >(initialTab ?? 'overview');

  const [showNewProject, setShowNewProject] = useState(false);
  const [projForm, setProjForm] = useState({
    code: `RR-${new Date().getFullYear().toString().slice(-2)}${Math.floor(Math.random() * 90 + 10)}`,
    name: '',
    clientName: '',
    location: '',
    category: 'construction' as 'construction' | 'renovation' | 'architecture' | 'interior',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2027-03-30',
    budgetPlanned: 500000000,
  });

  const [showNewTask, setShowNewTask] = useState(false);
  const [taskForm, setTaskForm] = useState({
    projectId: selectedProjectId ?? state?.projects[0]?.id ?? 1,
    title: '',
    description: '',
    priority: 'medium' as TaskPriority,
    assigneeId: state?.profiles[0]?.id ?? null,
    dueDate: '2026-12-28',
    weight: 20,
  });
  const [formErr, setFormErr] = useState<string | null>(null);

  if (!state) return null;
  const user = state.currentUser;
  const canCreateProject = hasPermission(user.role, 'projects', 'create');
  const canCreateTask = hasPermission(user.role, 'tasks', 'create');
  const canUpdateTask = hasPermission(user.role, 'tasks', 'update');

  const selectedProject = state.projects.find((p) => p.id === selectedProjectId) ?? null;

  const filteredProjects = state.projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.clientName.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    try {
      await createProject(projForm);
      setShowNewProject(false);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Gagal membuat proyek.');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    try {
      await createTask({
        ...taskForm,
        projectId: selectedProject?.id ?? taskForm.projectId,
      });
      setTaskForm((prev) => ({ ...prev, title: '', description: '' }));
      setShowNewTask(false);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Gagal membuat tugas.');
    }
  };

  // Dedicated Tasks Board View when navigated directly to /tasks
  if (initialTab === 'tasks' && !selectedProject) {
    const columns: { status: TaskStatus; label: string }[] = [
      { status: 'todo', label: 'To Do' },
      { status: 'in_progress', label: 'Dikerjakan' },
      { status: 'review', label: 'Tinjauan' },
      { status: 'completed', label: 'Selesai' },
      { status: 'blocked', label: 'Terhambat' },
    ];

    return (
      <div className="space-y-5">
        <SectionHeader
          title="Pengelolaan Tugas & Kanban"
          subtitle="Pantau seluruh pekerjaan lintas proyek dan perbarui status penyelesaian."
          action={
            canCreateTask && state.projects.length > 0 ? (
              <PrimaryButton onClick={() => setShowNewTask(true)}>
                <Plus className="w-4 h-4" />
                <span>Tambah Tugas</span>
              </PrimaryButton>
            ) : undefined
          }
        />

        {state.tasks.length === 0 ? (
          <EmptyState
            title="Belum Ada Tugas"
            description="Tambahkan item pekerjaan baru pada proyek untuk memantau progres tim."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            {columns.map((col) => {
              const colTasks = state.tasks.filter((t) => t.status === col.status);
              return (
                <SurfaceCard key={col.status} className="p-4 space-y-3 bg-[#FAFBF8]">
                  <div className="flex items-center justify-between border-b border-[#E2E5DC] pb-2">
                    <StatusText status={col.status} />
                    <span className="font-mono text-xs text-[#5E6961] tabular-nums">
                      {colTasks.length}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {colTasks.map((task) => {
                      const proj = state.projects.find((p) => p.id === task.projectId);
                      const assignee = state.profiles.find((p) => p.id === task.assigneeId);
                      return (
                        <div
                          key={task.id}
                          className="p-3 rounded-lg bg-white border border-[#E2E5DC] space-y-2"
                        >
                          <p className="text-sm font-medium text-[#202923] leading-snug">
                            {task.title}
                          </p>
                          <MetaLine
                            items={[proj?.code, assignee?.displayName ?? 'Unassigned', task.dueDate]}
                          />
                          {canUpdateTask && (
                            <select
                              aria-label={`Ubah status ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                updateTaskStatus(task.id, e.target.value as TaskStatus)
                              }
                              className="w-full h-9 px-2 rounded border border-[#D4D9CD] bg-[#F4F5F1] text-xs font-medium text-[#202923]"
                            >
                              {columns.map((c) => (
                                <option key={c.status} value={c.status}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}

        <ModalDialog open={showNewTask} title="Tambah Tugas Proyek" onClose={() => setShowNewTask(false)}>
          <form onSubmit={handleCreateTask} className="space-y-4">
            {formErr && <ErrorBanner message={formErr} onDismiss={() => setFormErr(null)} />}
            <div>
              <label className="block text-xs font-medium mb-1">Proyek</label>
              <select
                value={taskForm.projectId}
                onChange={(e) => setTaskForm({ ...taskForm, projectId: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Judul Pekerjaan</label>
              <input
                type="text"
                required
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
                placeholder="Contoh: Pemasangan Plafon Gypsum Ruang Tamu"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Prioritas</label>
                <select
                  value={taskForm.priority}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })
                  }
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tenggat</label>
                <input
                  type="date"
                  required
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Penanggung Jawab</label>
              <select
                value={taskForm.assigneeId ?? ''}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    assigneeId: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                <option value="">Pilih anggota tim</option>
                {state.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </div>
            <PrimaryButton type="submit" className="w-full justify-center">
              Simpan Tugas
            </PrimaryButton>
          </form>
        </ModalDialog>
      </div>
    );
  }

  // Project Detail Workspace
  if (selectedProject) {
    const pTasks = state.tasks.filter((t) => t.projectId === selectedProject.id);
    const pReports = state.progressReports.filter((r) => r.projectId === selectedProject.id);
    const pRequests = state.materialRequests.filter((m) => m.projectId === selectedProject.id);
    const pExpenses = state.expenses.filter((e) => e.projectId === selectedProject.id);
    const pDocs = state.documents.filter((d) => d.projectId === selectedProject.id);
    const pIssues = state.issues.filter((i) => i.projectId === selectedProject.id);
    const pFinance = computeProjectFinancialSummary(selectedProject.budgetPlanned, pExpenses);

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedProjectId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E6961] hover:text-[#202923] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Daftar Proyek</span>
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#202923]">
                {selectedProject.name}
              </h2>
              <StatusText status={selectedProject.status} />
            </div>
            <MetaLine
              items={[
                selectedProject.code,
                selectedProject.clientName,
                selectedProject.location,
                `${selectedProject.startDate} s/d ${selectedProject.endDate}`,
              ]}
            />
          </div>
          {canCreateTask && (
            <PrimaryButton
              onClick={() => {
                setTaskForm((prev) => ({ ...prev, projectId: selectedProject.id }));
                setShowNewTask(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Tugas</span>
            </PrimaryButton>
          )}
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-[#E2E5DC]">
          {(
            [
              ['overview', 'Ringkasan'],
              ['tasks', `Tugas (${pTasks.length})`],
              ['progress', `Progres (${pReports.length})`],
              ['materials', `Material (${pRequests.length})`],
              ['finance', 'Keuangan'],
              ['documents', `Dokumen (${pDocs.length})`],
              ['issues', `Kendala (${pIssues.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setProjectTab(id)}
              className={`min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium rounded-t-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                projectTab === id
                  ? 'bg-white border border-b-0 border-[#E2E5DC] text-[#202923]'
                  : 'text-[#5E6961] hover:text-[#202923]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {projectTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SurfaceCard className="p-5 space-y-3">
              <span className="text-xs text-[#5E6961]">Progres Tertimbang</span>
              <p className="font-display text-3xl font-bold tabular-nums">
                {selectedProject.progressPercent}%
              </p>
              <div className="h-2 rounded-full bg-[#ECEFE7] overflow-hidden">
                <div
                  className="h-full bg-[#202923]"
                  style={{ width: `${selectedProject.progressPercent}%` }}
                />
              </div>
              <MetaLine items={[`${pTasks.filter((t) => t.status === 'completed').length}/${pTasks.length} tugas selesai`]} />
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-2">
              <span className="text-xs text-[#5E6961]">Anggaran &amp; Realisasi</span>
              <p className="font-display text-2xl font-bold tabular-nums">
                {formatCurrencyIDR(pFinance.approvedAmount)}
              </p>
              <MetaLine
                items={[
                  `RAB ${formatCurrencyIDR(selectedProject.budgetPlanned)}`,
                  `Sisa ${formatCurrencyIDR(pFinance.remainingBudget)}`,
                ]}
              />
            </SurfaceCard>

            <SurfaceCard className="p-5 space-y-2">
              <span className="text-xs text-[#5E6961]">Tim Terdaftar</span>
              <p className="font-display text-2xl font-bold tabular-nums">
                {selectedProject.memberIds.length} Anggota
              </p>
              <MetaLine items={[`${pIssues.filter((i) => i.status === 'open').length} kendala terbuka`]} />
            </SurfaceCard>
          </div>
        )}

        {projectTab === 'tasks' && (
          <SurfaceCard className="divide-y divide-[#ECEFE7]">
            {pTasks.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#5E6961]">Belum ada tugas pada proyek ini.</div>
            ) : (
              pTasks.map((task) => {
                const assignee = state.profiles.find((p) => p.id === task.assigneeId);
                return (
                  <div
                    key={task.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#202923]">{task.title}</p>
                      <MetaLine
                        items={[
                          assignee?.displayName ?? 'Belum ditugaskan',
                          `Prioritas: ${task.priority}`,
                          `Bobot ${task.weight}%`,
                          `Tenggat ${task.dueDate}`,
                        ]}
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusText status={task.status} />
                      {canUpdateTask && (
                        <select
                          value={task.status}
                          onChange={(e) => updateTaskStatus(task.id, e.target.value as TaskStatus)}
                          className="h-9 px-2.5 rounded-lg border border-[#D4D9CD] bg-[#F4F5F1] text-xs font-medium"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">Dikerjakan</option>
                          <option value="review">Tinjauan</option>
                          <option value="completed">Selesai</option>
                          <option value="blocked">Terhambat</option>
                        </select>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </SurfaceCard>
        )}

        {projectTab === 'progress' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pReports.map((rep) => (
              <SurfaceCard key={rep.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <MetaLine items={[rep.reportDate, `${rep.workerCount} pekerja`, `${rep.progressPercent}%`]} />
                  <StatusText status={rep.status} />
                </div>
                <p className="text-sm text-[#202923]">{rep.workSummary}</p>
                {rep.photoUrls[0] && (
                  <SafeImage
                    src={rep.photoUrls[0]}
                    alt={`Dokumentasi ${rep.reportDate}`}
                    className="w-full h-44 object-cover rounded-lg"
                  />
                )}
              </SurfaceCard>
            ))}
          </div>
        )}

        {projectTab === 'materials' && (
          <SurfaceCard className="divide-y divide-[#ECEFE7]">
            {pRequests.map((mr) => {
              const mat = state.materialItems.find((m) => m.id === mr.materialId);
              return (
                <div key={mr.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#202923]">
                      {mat?.name ?? 'Material'} — <span className="font-mono">{mr.quantity} {mr.unit}</span>
                    </p>
                    <MetaLine items={[mr.requestNumber, `Dibutuhkan ${mr.requiredDate}`]} />
                  </div>
                  <StatusText status={mr.status} />
                </div>
              );
            })}
          </SurfaceCard>
        )}

        {projectTab === 'finance' && (
          <SurfaceCard className="divide-y divide-[#ECEFE7]">
            {pExpenses.map((exp) => (
              <div key={exp.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#202923]">{exp.description}</p>
                  <MetaLine items={[exp.expenseNumber, exp.vendorName, exp.category]} />
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-semibold tabular-nums">
                    {formatCurrencyIDR(exp.amountPlanned)}
                  </p>
                  <StatusText status={exp.status} />
                </div>
              </div>
            ))}
          </SurfaceCard>
        )}

        {projectTab === 'documents' && (
          <SurfaceCard className="divide-y divide-[#ECEFE7]">
            {pDocs.map((doc) => (
              <div key={doc.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#202923]">{doc.title}</p>
                  <MetaLine items={[doc.docType, doc.version, `${doc.fileSizeKb} KB`]} />
                </div>
                <span className="text-xs font-mono text-[#5E6961]">{doc.version}</span>
              </div>
            ))}
          </SurfaceCard>
        )}

        {projectTab === 'issues' && (
          <SurfaceCard className="divide-y divide-[#ECEFE7]">
            {pIssues.map((iss) => (
              <div key={iss.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-[#202923]">{iss.title}</p>
                  <StatusText status={iss.status} />
                </div>
                <p className="text-xs text-[#556159]">{iss.description}</p>
              </div>
            ))}
          </SurfaceCard>
        )}

        <ModalDialog open={showNewTask} title="Tambah Tugas Proyek" onClose={() => setShowNewTask(false)}>
          <form onSubmit={handleCreateTask} className="space-y-4">
            {formErr && <ErrorBanner message={formErr} onDismiss={() => setFormErr(null)} />}
            <div>
              <label className="block text-xs font-medium mb-1">Judul Pekerjaan</label>
              <input
                type="text"
                required
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Prioritas</label>
                <select
                  value={taskForm.priority}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })
                  }
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Bobot (%)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={taskForm.weight}
                  onChange={(e) => setTaskForm({ ...taskForm, weight: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
                />
              </div>
            </div>
            <PrimaryButton type="submit" className="w-full justify-center">
              Simpan Tugas
            </PrimaryButton>
          </form>
        </ModalDialog>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Daftar Proyek"
        subtitle="Kelola proyek konstruksi, renovasi, arsitektur, dan desain interior."
        action={
          canCreateProject ? (
            <PrimaryButton onClick={() => setShowNewProject(true)}>
              <Plus className="w-4 h-4" />
              <span>Proyek Baru</span>
            </PrimaryButton>
          ) : undefined
        }
      />

      {/* Search & Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5E6961] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama proyek, atau klien..."
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-lg border border-[#D4D9CD] bg-white text-sm focus:outline-none focus:border-[#202923]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#E9ECE4] self-start">
          {[
            ['all', 'Semua'],
            ['active', 'Aktif'],
            ['planning', 'Perencanaan'],
            ['completed', 'Selesai'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                statusFilter === key
                  ? 'bg-white text-[#202923] shadow-xs'
                  : 'text-[#556159] hover:text-[#202923]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <EmptyState
          title="Tidak Ada Proyek Ditemukan"
          description="Sesuaikan pencarian Anda atau buat proyek operasional baru."
          action={
            canCreateProject ? (
              <SecondaryButton onClick={() => setShowNewProject(true)}>
                <Briefcase className="w-4 h-4" />
                <span>Buat Proyek</span>
              </SecondaryButton>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <SurfaceCard
              key={project.id}
              className="p-5 flex flex-col justify-between gap-4 hover:border-[#B6BEB0] transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#5E6961]">{project.code}</span>
                  <StatusText status={project.status} />
                </div>
                <h3 className="font-display text-lg font-bold text-[#202923]">{project.name}</h3>
                <MetaLine items={[project.clientName, project.location]} />
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#5E6961]">Progres</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {project.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#ECEFE7] overflow-hidden">
                    <div
                      className="h-full bg-[#202923]"
                      style={{ width: `${project.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#ECEFE7] text-xs">
                  <span className="font-mono text-[#556159] tabular-nums">
                    RAB {formatCurrencyIDR(project.budgetPlanned)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(project.id)}
                    className="font-semibold text-[#202923] hover:underline cursor-pointer"
                  >
                    Kelola Proyek →
                  </button>
                </div>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}

      <ModalDialog open={showNewProject} title="Buat Proyek Baru" onClose={() => setShowNewProject(false)}>
        <form onSubmit={handleCreateProject} className="space-y-4">
          {formErr && <ErrorBanner message={formErr} onDismiss={() => setFormErr(null)} />}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Kode Proyek</label>
              <input
                type="text"
                required
                value={projForm.code}
                onChange={(e) => setProjForm({ ...projForm, code: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Nama Proyek</label>
              <input
                type="text"
                required
                value={projForm.name}
                onChange={(e) => setProjForm({ ...projForm, name: e.target.value })}
                placeholder="Contoh: Renovasi Villa Ubud"
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Nama Klien</label>
              <input
                type="text"
                required
                value={projForm.clientName}
                onChange={(e) => setProjForm({ ...projForm, clientName: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kategori</label>
              <select
                value={projForm.category}
                onChange={(e) =>
                  setProjForm({
                    ...projForm,
                    category: e.target.value as
                      | 'construction'
                      | 'renovation'
                      | 'architecture'
                      | 'interior',
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              >
                <option value="construction">Konstruksi</option>
                <option value="renovation">Renovasi</option>
                <option value="architecture">Arsitektur</option>
                <option value="interior">Desain Interior</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Lokasi Proyek</label>
            <input
              type="text"
              required
              value={projForm.location}
              onChange={(e) => setProjForm({ ...projForm, location: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={projForm.startDate}
                onChange={(e) => setProjForm({ ...projForm, startDate: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Target Selesai</label>
              <input
                type="date"
                required
                value={projForm.endDate}
                onChange={(e) => setProjForm({ ...projForm, endDate: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Nilai RAB Terencana (IDR)</label>
            <input
              type="number"
              min={0}
              required
              value={projForm.budgetPlanned}
              onChange={(e) => setProjForm({ ...projForm, budgetPlanned: Number(e.target.value) })}
              className="w-full min-h-[44px] px-3 rounded-lg border border-[#D4D9CD] text-sm font-mono"
            />
          </div>
          <PrimaryButton type="submit" className="w-full justify-center">
            Simpan Proyek
          </PrimaryButton>
        </form>
      </ModalDialog>
    </div>
  );
}
