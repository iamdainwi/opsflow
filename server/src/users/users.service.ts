import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { createId } from '@paralleldrive/cuid2';
import {
  InjectDrizzle,
  eq,
  users,
  type MySql2Database,
  type Role,
} from '../database/index.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

const publicColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.roles,
};

const isDuplicateKeyError = (error: unknown): boolean => {
  const e = error as { code?: string; cause?: { code?: string } };
  return (e?.cause?.code ?? e?.code) === 'ER_DUP_ENTRY';
};

@Injectable()
export class UsersService {
  constructor(
    @InjectDrizzle() private readonly db: MySql2Database,
    private readonly audit: AuditService,
  ) {}

  async create(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<PublicUser> {
    const id = createId();
    try {
      await this.db.insert(users).values({ id, ...input });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
    return { id, name: input.name, email: input.email, role: 'employee' };
  }

  findAll(): Promise<PublicUser[]> {
    return this.db.select(publicColumns).from(users);
  }

  async findById(id: string): Promise<PublicUser | undefined> {
    const [user] = await this.db
      .select(publicColumns)
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user;
  }

  async getById(id: string): Promise<PublicUser> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async findByEmailWithPassword(email: string) {
    const [user] = await this.db
      .select({ ...publicColumns, password: users.password })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return user;
  }

  async updateRole(
    actorId: string,
    id: string,
    role: Role,
  ): Promise<PublicUser> {
    const user = await this.getById(id);
    if (user.role === role) return user;

    await this.db.transaction(async (tx) => {
      await tx.update(users).set({ roles: role }).where(eq(users.id, id));
      await this.audit.record(tx, {
        actorId,
        action: 'USER_ROLE_CHANGED',
        previousState: { userId: id, role: user.role },
        newState: { userId: id, role },
      });
    });
    return { ...user, role };
  }
}
