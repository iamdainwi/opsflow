import type { Metadata } from 'next';
import { RequireStaff } from '@/features/auth/components/require-staff';
import { UsersTable } from '@/features/users/components/users-table';

export const metadata: Metadata = { title: 'Users' };

export default function UsersPage() {
  return (
    <RequireStaff>
      <UsersTable />
    </RequireStaff>
  );
}
