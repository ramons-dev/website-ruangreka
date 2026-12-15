import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { LoginView } from './components/auth/LoginView';
import { OnboardingView } from './components/auth/OnboardingView';
import { AccessDeniedView } from './components/auth/AccessDeniedView';
import { AppShell } from './components/layout/AppShell';
import { LoadingSkeleton } from './components/ui/Primitives';
import { DashboardView } from './features/dashboard/DashboardView';
import { ProjectsView } from './features/projects/ProjectsView';
import { AttendanceView } from './features/attendance/AttendanceView';
import { InventoryView } from './features/inventory/InventoryView';
import { ProgressView } from './features/progress/ProgressView';
import { ApprovalsView } from './features/approvals/ApprovalsView';
import { FinanceView } from './features/finance/FinanceView';
import {
  AuditLogsView,
  DocumentsView,
  IssuesView,
  NotificationsView,
  ProfileView,
  ReportsView,
  TeamView,
} from './features/operations/OperationsViews';

function RuangRekaRouter() {
  const { mode, activeModule } = useWorkspace();

  if (mode === 'loading') {
    return (
      <div className="min-h-screen bg-[#F4F5F1] p-6 sm:p-10 max-w-6xl mx-auto">
        <LoadingSkeleton />
      </div>
    );
  }

  if (mode === 'unauthenticated') {
    return <LoginView />;
  }

  if (mode === 'access_denied') {
    return <AccessDeniedView />;
  }

  if (mode === 'onboarding') {
    return <OnboardingView />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'projects':
        return <ProjectsView />;
      case 'tasks':
        return <ProjectsView initialTab="tasks" />;
      case 'attendance':
        return <AttendanceView />;
      case 'inventory':
        return <InventoryView />;
      case 'progress':
        return <ProgressView />;
      case 'approvals':
        return <ApprovalsView />;
      case 'finance':
        return <FinanceView />;
      case 'documents':
        return <DocumentsView />;
      case 'issues':
        return <IssuesView />;
      case 'team':
        return <TeamView />;
      case 'reports':
        return <ReportsView />;
      case 'notifications':
        return <NotificationsView />;
      case 'audit':
        return <AuditLogsView />;
      case 'profile':
        return <ProfileView />;
      default:
        return <DashboardView />;
    }
  };

  return <AppShell>{renderModule()}</AppShell>;
}

export default function App() {
  return (
    <WorkspaceProvider>
      <RuangRekaRouter />
    </WorkspaceProvider>
  );
}
