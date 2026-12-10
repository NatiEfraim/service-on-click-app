import { Guard } from '@/components/layout/Guard';
import { DomainDashboard } from '@/features/dashboard/DomainDashboard';

export default function DashboardPage() {
  return (
    <Guard title={'דשבורד תחום'} capability="dashboard.view">
      <DomainDashboard />
    </Guard>
  );
}
