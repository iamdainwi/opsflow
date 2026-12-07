'use client';

import type { ReactNode } from 'react';
import { ShieldAlertIcon } from 'lucide-react';
import { isStaff } from '@/api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentUser } from '../hooks';

// UX gate only: the API enforces the same rule on every request.
export function RequireStaff({ children }: { children: ReactNode }) {
  const { data: user } = useCurrentUser();

  if (!user) return <Skeleton className="h-40 w-full" />;
  if (!isStaff(user.role)) {
    return (
      <Alert>
        <ShieldAlertIcon />
        <AlertTitle>No access</AlertTitle>
        <AlertDescription>
          This page is for managers and admins.
        </AlertDescription>
      </Alert>
    );
  }
  return <>{children}</>;
}
