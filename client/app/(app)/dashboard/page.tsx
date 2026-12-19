import type { Metadata } from 'next';
import { RequireStaff } from '@/features/auth/components/require-staff';
import { Report } from '@/features/dashboard/report';
import { StatsView } from '@/features/dashboard/stats-view';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return (
    <RequireStaff>
      <StatsView />
      <Report />
    </RequireStaff>
  );
}
