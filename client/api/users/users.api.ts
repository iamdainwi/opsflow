import { http } from '../client';
import type { Role } from '../common/enums';
import type { User } from './users.types';

export const usersApi = {
  me: () => http.get<User>('/users/me').then((r) => r.data),
  list: () => http.get<User[]>('/users').then((r) => r.data),
  updateRole: (id: string, role: Role) =>
    http.patch<User>(`/users/${id}/role`, { role }).then((r) => r.data),
};
