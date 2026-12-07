import { http } from '../client';
import type { User } from '../users/users.types';
import type { LoginPayload, LoginResult, RegisterPayload } from './auth.types';

export const authApi = {
  login: (payload: LoginPayload) =>
    http.post<LoginResult>('/auth/login', payload).then((r) => r.data),
  register: (payload: RegisterPayload) =>
    http.post<User>('/auth/register', payload).then((r) => r.data),
  logout: () => http.post<void>('/auth/logout').then(() => undefined),
};
