import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import { Throttle } from '@nestjs/throttler';
import {
  Setup,
  Settings,
  Address,
  Password,
  Accept,
  Change,
  Suspension,
  Enroll,
} from './dto/account.dto.js';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import { createId } from '@paralleldrive/cuid2';
import { TOTP, Secret } from 'otpauth';
import { gt } from 'drizzle-orm';
import {
  InjectDrizzle,
  type MySql2Database,
  users,
  templates,
  organization,
  sessions,
  grants,
  and,
  eq,
  desc,
  notifications,
  outbox,
  auditLogs,
} from '../database/index.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthUser } from './auth.types.js';

import { digest, seal, unseal } from './secrets.js';
import { mail } from '../notifications.js';
import { AuthService } from './auth.service.js';

async function hash(password: string) {
  if (Buffer.byteLength(password) > 72)
    throw new BadRequestException('Password exceeds 72 bytes');
  return bcrypt.hash(password, Number(process.env.BCRYPT_SALT_ROUNDS || 12));
}
@Controller('account')
export class AccountController {
  constructor(
    @InjectDrizzle() private db: MySql2Database,
    private auth: AuthService,
    @Inject(REDIS_CLIENT) private redis: Redis,
  ) {}
  @Public() @Get('setup') async status() {
    const [org] = await this.db.select().from(organization);
    return {
      configured: !!org,
      company: org?.name,
      logo: org?.logo,
      registration: process.env.ALLOW_REGISTRATION === 'true',
    };
  }
  @Public() @Post('setup') async setup(@Body() dto: Setup) {
    const expected = process.env.SETUP_TOKEN;
    if (
      !expected ||
      expected.length < 24 ||
      !timingSafeEqual(
        Buffer.from(digest(expected)),
        Buffer.from(digest(dto.token)),
      )
    )
      throw new ForbiddenException('Invalid setup token');
    const password = await hash(dto.password);
    await this.db.transaction(async (tx) => {
      if ((await tx.select().from(organization).for('update')).length)
        throw new ConflictException('Already configured');
      await tx.delete(sessions);
      await tx.insert(organization).values({
        id: 1,
        name: dto.company,
        timezone: dto.timezone,
        weekdays: [1, 2, 3, 4, 5],
      });
      const [existing] = await tx
        .select()
        .from(users)
        .where(eq(users.email, dto.email))
        .for('update');
      if (existing) {
        if (
          existing.roles !== 'admin' ||
          existing.suspended ||
          !(await bcrypt.compare(dto.password, existing.password))
        )
          throw new ConflictException(
            'Use the existing administrator credentials',
          );
      }
      const admin = existing?.id ?? createId();
      if (!existing)
        await tx.insert(users).values({
          id: admin,
          name: dto.name,
          email: dto.email,
          password,
          roles: 'admin',
        });
      for (const kind of ['access', 'equipment', 'software'] as const)
        await tx.insert(templates).values({
          kind,
          reviewer: admin,
          owner: admin,
          escalation: admin,
          priority: 'MEDIUM',
          reviewHours: 8,
          fulfillHours: 16,
        });
    });
    return { configured: true };
  }
  @Roles('admin') @Get('settings') async settings() {
    const [org] = await this.db.select().from(organization);
    return {
      ...org,
      cache: await this.redis.ping().then(
        () => true,
        () => false,
      ),
      smtp: !!process.env.SMTP_HOST,
      failed: await this.db
        .select({ id: outbox.id, createdAt: outbox.createdAt })
        .from(outbox)
        .where(eq(outbox.state, 'failed'))
        .limit(100),
    };
  }
  @Roles('admin') @Patch('settings') async save(@Body() dto: Settings) {
    if (dto.startHour >= dto.endHour)
      throw new BadRequestException('Invalid business hours');
    await this.db.update(organization).set(dto).where(eq(organization.id, 1));
  }
  @Roles('admin') @Post('test-mail') async test(
    @CurrentUser() actor: AuthUser,
  ) {
    if (!process.env.SMTP_HOST)
      throw new BadRequestException('Configure SMTP_HOST on the server');
    await mail(
      this.db,
      actor.email,
      'OpsFlow test',
      'Your email delivery is working.',
    );
  }
  @Roles('admin') @Post('retry/:id') async retry(@Param('id') id: string) {
    await this.db
      .update(outbox)
      .set({ state: 'pending' })
      .where(and(eq(outbox.id, id), eq(outbox.state, 'failed')));
  }
  private async issue(address: string, purpose: 'invite' | 'reset') {
    const email = address.toLowerCase();
    const token = randomBytes(32).toString('base64url');
    const url =
      (process.env.PUBLIC_URL || 'http://localhost:3001') +
      '/' +
      purpose +
      '#' +
      token;
    await this.db.transaction(async (tx) => {
      await tx
        .delete(grants)
        .where(and(eq(grants.email, email), eq(grants.purpose, purpose)));
      await tx.insert(grants).values({
        purpose,
        email,
        digest: digest(token),
        expires: new Date(
          Date.now() + (purpose === 'invite' ? 48 : 0.5) * 3600000,
        ),
      });
      if (process.env.SMTP_HOST)
        await mail(
          tx,
          email,
          purpose === 'invite' ? 'Join OpsFlow' : 'Reset your password',
          url,
        );
    });
    return { url };
  }
  @Roles('admin') @Post('invite') async invite(@Body() dto: Address) {
    if (
      (
        await this.db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, dto.email))
      ).length
    )
      throw new ConflictException('Already registered');
    return this.issue(dto.email, 'invite');
  }
  @Public()
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @Post('forgot')
  async forgot(@Body() dto: Address) {
    if (
      process.env.SMTP_HOST &&
      (
        await this.db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.email, dto.email), eq(users.suspended, false)))
      ).length
    )
      await this.issue(dto.email, 'reset');
    return { accepted: true };
  }
  @Public() @Post('accept') async accept(@Body() dto: Accept) {
    const password = await hash(dto.password);
    await this.db.transaction(async (tx) => {
      const [link] = await tx
        .select()
        .from(grants)
        .where(
          and(
            eq(grants.digest, digest(dto.token)),
            gt(grants.expires, new Date()),
          ),
        )
        .for('update');
      if (!link) throw new BadRequestException('Link expired or already used');
      if (link.purpose === 'invite') {
        if (!dto.name?.trim()) throw new BadRequestException('Enter a name');
        await tx
          .insert(users)
          .values({ name: dto.name.trim(), email: link.email, password });
      } else {
        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.email, link.email))
          .for('update');
        if (!user || user.suspended)
          throw new BadRequestException('Account unavailable');
        await tx.update(users).set({ password }).where(eq(users.id, user.id));
        await tx.delete(sessions).where(eq(sessions.userId, user.id));
      }
      await tx.delete(grants).where(eq(grants.email, link.email));
    });
    return { ok: true };
  }
  @Post('password') async password(
    @CurrentUser() actor: AuthUser,
    @Body() dto: Change,
  ) {
    const password = await hash(dto.password);
    await this.db.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, actor.id))
        .for('update');
      if (!(await bcrypt.compare(dto.current, user.password)))
        throw new BadRequestException('Check your current password');
      await tx.update(users).set({ password }).where(eq(users.id, actor.id));
      await tx.delete(grants).where(eq(grants.email, user.email));
      await tx.delete(sessions).where(eq(sessions.userId, actor.id));
    });
  }
  @Public()
  @Throttle({ default: { ttl: 60000, limit: 6 } })
  @Post('enroll')
  async enroll(@Body() dto: Enroll) {
    const user = await this.auth.credentials(dto);
    if (user.mfa) throw new ConflictException('Already enrolled');
    if (!dto.enrollment) {
      const secret = new Secret({ size: 20 }).base32;
      return {
        secret,
        enrollment: seal(
          JSON.stringify({ secret, id: user.id, expires: Date.now() + 600000 }),
        ),
      };
    }
    let data;
    try {
      data = JSON.parse(unseal(dto.enrollment));
    } catch {
      throw new BadRequestException('Restart enrollment');
    }
    const otp = new TOTP({ secret: data.secret });
    const delta = otp.validate({ token: dto.code || '', window: 1 });
    if (data.id !== user.id || data.expires < Date.now() || delta === null)
      throw new BadRequestException('Invalid code or expired setup');
    const recovery = Array.from({ length: 8 }, () =>
      randomBytes(8).toString('hex'),
    );
    await this.db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .for('update');
      if (current.mfa || current.password !== user.password)
        throw new ConflictException('Restart enrollment');
      await tx
        .update(users)
        .set({
          mfa: seal(data.secret),
          recovery: recovery.map(digest),
          lastOtp: otp.counter() + delta,
        })
        .where(eq(users.id, user.id));
      await tx.delete(sessions).where(eq(sessions.userId, user.id));
    });
    return { recovery };
  }
  @Get('sessions') async list(@CurrentUser() actor: AuthUser) {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(
        and(eq(sessions.userId, actor.id), gt(sessions.expires, new Date())),
      );
    return rows.map((s) => ({ ...s, current: s.id === actor.sid }));
  }
  @Delete('sessions/:id') async revoke(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
  ) {
    await this.db
      .delete(sessions)
      .where(
        and(
          eq(sessions.userId, actor.id),
          id === 'all'
            ? undefined
            : eq(sessions.id, id === 'current' ? actor.sid! : id),
        ),
      );
  }
  @Roles('admin') @Patch('users/:id') async suspend(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: Suspension,
  ) {
    if (id === actor.id) throw new ForbiddenException();
    await this.db.transaction(async (tx) => {
      await tx.select().from(organization).for('update');
      const [target] = await tx
        .select()
        .from(users)
        .where(eq(users.id, id))
        .for('update');
      if (!target) throw new NotFoundException();
      const [admin] = await tx
        .select()
        .from(users)
        .where(eq(users.id, actor.id))
        .for('update');
      if (admin.suspended || admin.roles !== 'admin')
        throw new ForbiddenException();
      await tx
        .update(users)
        .set({ suspended: dto.suspended })
        .where(eq(users.id, id));
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await tx.delete(grants).where(eq(grants.email, target.email));
      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: 'ACCOUNT_CHANGED',
        newState: { userId: id, suspended: dto.suspended },
      });
    });
  }
  @Get('notifications') inbox(@CurrentUser() actor: AuthUser) {
    return this.db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, actor.id))
      .orderBy(desc(notifications.createdAt))
      .limit(100);
  }
  @Post('read') async read(@CurrentUser() actor: AuthUser) {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(eq(notifications.userId, actor.id));
  }
  @Roles('admin') @Get('audit') history() {
    return this.db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.seq))
      .limit(500);
  }
}
