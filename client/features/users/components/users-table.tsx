'use client';

import { ROLES, type Role } from '@/api';
import { PageHeader } from '@/components/layout/page-header';
import { OptionSelect } from '@/components/shared/option-select';
import { QueryError } from '@/components/shared/query-error';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCurrentUser } from '@/features/auth/hooks';
import { humanize } from '@/lib/format';
import { useUpdateRole, useUsers } from '../hooks';

const ROLE_OPTIONS = ROLES.map((value) => ({ value, label: humanize(value) }));

export function UsersTable() {
  const { data: me } = useCurrentUser();
  const users = useUsers();
  const updateRole = useUpdateRole();
  const isAdmin = me?.role === 'admin';

  return (
    <>
      <PageHeader
        title="Users"
        description={
          isAdmin
            ? 'Manage who can review and administer requests.'
            : 'People in your organization.'
        }
      />
      {users.isError ? (
        <QueryError error={users.error} retry={() => users.refetch()} />
      ) : !users.data ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.data.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    {isAdmin && user.id !== me?.id ? (
                      <OptionSelect<Role>
                        value={user.role}
                        options={ROLE_OPTIONS}
                        disabled={updateRole.isPending}
                        onChange={(role) =>
                          updateRole.mutate({ id: user.id, role })
                        }
                        className="w-36"
                      />
                    ) : (
                      <Badge variant="secondary">
                        {humanize(user.role)}
                        {user.id === me?.id && ' (you)'}
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
