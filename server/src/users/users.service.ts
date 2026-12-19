import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { gt } from 'drizzle-orm';
import { TOTP } from 'otpauth';
import { digest, unseal } from '../auth/secrets.js';
import { AuditService } from '../audit/audit.service.js';
import { createId } from '@paralleldrive/cuid2';
import {
  InjectDrizzle,
  eq,
  sessions,
  organization,
  and,
  users,
  type MySql2Database,
  type Role,
} from '../database/index.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  suspended?: boolean;
}

const publicColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.roles,
  suspended: users.suspended,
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

  async openSession(id: string, password: string, code?: string) {
    return this.db.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, id))
        .for('update');
      if (!user || user.suspended || user.password !== password)
        throw new UnauthorizedException();
      if (user.mfa) {
        const otp = new TOTP({ secret: unseal(user.mfa) });
        const delta = otp.validate({ token: code || '', window: 1 });
        if (delta !== null && otp.counter() + delta > (user.lastOtp || 0)) {
          await tx
            .update(users)
            .set({ lastOtp: otp.counter() + delta })
            .where(eq(users.id, id));
        } else if (code && user.recovery?.includes(digest(code))) {
          await tx
            .update(users)
            .set({ recovery: user.recovery.filter((c) => c !== digest(code)) })
            .where(eq(users.id, id));
        } else
          throw new UnauthorizedException(
            'Enter a fresh authenticator or recovery code',
          );
      } else if (
        user.roles === 'admin' &&
        (process.env.NODE_ENV === 'production' ||
          (await tx.select().from(organization)).length)
      ) {
        throw new ForbiddenException(
          'Set up an authenticator before signing in as administrator',
        );
      }
      const sid = createId();
      await tx
        .insert(sessions)
        .values({
          userId: id,
          id: sid,
          expires: new Date(
            Date.now() +
              1000 * Number(process.env.JWT_EXPIRES_IN_SECONDS || 3600),
          ),
        });
      return sid;
    });
  }
  async fromSession(id: string, sid?: string) {
    if (!sid) return;
    const [user] = await this.db
      .select(publicColumns)
      .from(users)
      .innerJoin(sessions, eq(users.id, sessions.userId))
      .where(
        and(
          eq(users.id, id),
          eq(users.suspended, false),
          eq(sessions.id, sid),
          gt(sessions.expires, new Date()),
        ),
      );
    return user;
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
      .select({ ...publicColumns, mfa: users.mfa, password: users.password })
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
      await tx.select().from(organization).for('update');
      const [admin] = await tx
        .select()
        .from(users)
        .where(eq(users.id, actorId))
        .for('update');
      if (
        !admin ||
        admin.suspended ||
        admin.roles !== 'admin' ||
        id === actorId
      )
        throw new ForbiddenException();
      await tx.delete(sessions).where(eq(sessions.userId, id));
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
