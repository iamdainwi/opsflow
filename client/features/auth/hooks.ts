'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  authApi,
  usersApi,
  type LoginPayload,
  type RegisterPayload,
} from '@/api';
import { userKeys } from '@/features/users/keys';

export function useCurrentUser() {
  return useQuery({
    queryKey: userKeys.me,
    queryFn: usersApi.me,
    staleTime: 5 * 60_000,
  });
}

export function useLogin(redirectTo: string) {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(userKeys.me, user);
      router.replace(redirectTo);
    },
  });
}

export function useRegister(redirectTo: string) {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: RegisterPayload) => {
      await authApi.register(payload);
      return authApi.login({
        email: payload.email,
        password: payload.password,
      });
    },
    onSuccess: ({ user }) => {
      queryClient.setQueryData(userKeys.me, user);
      router.replace(redirectTo);
    },
  });
}

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      // Drop every cached query so the next user never sees this one's data.
      queryClient.clear();
      router.replace('/login');
    },
  });
}
