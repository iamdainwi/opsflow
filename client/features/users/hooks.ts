'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  getErrorMessage,
  isStaff,
  usersApi,
  type Role,
  type User,
} from '@/api';
import { useCurrentUser } from '@/features/auth/hooks';
import { userKeys } from './keys';

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: userKeys.list,
    queryFn: usersApi.list,
    enabled,
  });
}

// Only staff may list users; for everyone else this stays empty and names fall back.
export function useUserDirectory() {
  const { data: me } = useCurrentUser();
  const { data: users } = useUsers(!!me && isStaff(me.role));

  return useMemo(() => {
    const byId = new Map<string, User>((users ?? []).map((u) => [u.id, u]));
    return {
      users: users ?? [],
      // Real name, or the viewer's own id rendered as "You" unless `plain` is set.
      nameOf: (id: string | null | undefined, plain = false) =>
        !id
          ? undefined
          : id === me?.id && !plain
            ? 'You'
            : (byId.get(id)?.name ?? (id === me?.id ? me.name : undefined)),
    };
  }, [users, me]);
}

export function useUpdateRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      usersApi.updateRole(id, role),
    onSuccess: (user) => {
      toast.success(`${user.name} is now ${user.role}`);
      return queryClient.invalidateQueries({ queryKey: userKeys.list });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
