'use client';

import { useState } from 'react';
import { Invite, Suspend } from '@/features/workspace';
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
  const [q, search] = useState('');
  const [page, go] = useState(0);
  const filtered =
    users.data?.filter((u) =>
      (u.name + ' ' + u.email).toLowerCase().includes(q.toLowerCase()),
    ) ?? [];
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
      {isAdmin && <Invite />}
      <input
        aria-label="Search users"
        className="control max-w-sm"
        value={q}
        placeholder="Search by name or email"
        onChange={(e) => {
          go(0);
          search(e.target.value);
        }}
      />
      {filtered.length > 25 && (
        <div className="flex gap-4">
          <button disabled={!page} onClick={() => go(page - 1)}>
            Previous
          </button>
          Page {page + 1}
          <button
            disabled={(page + 1) * 25 >= filtered.length}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </div>
      )}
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
                <TableHead>Access</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice(page * 25, page * 25 + 25).map((user) => (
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
                  <TableCell>
                    {isAdmin && user.id !== me?.id ? (
                      <Suspend user={user} />
                    ) : user.suspended ? (
                      'Suspended'
                    ) : (
                      'Active'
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
