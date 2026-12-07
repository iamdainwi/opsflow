import type { Role } from '../common/enums';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
