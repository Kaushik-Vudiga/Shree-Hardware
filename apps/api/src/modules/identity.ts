import { Verification, authAttempt } from './verification.js';
import { confirmEmail } from '@shree/contracts';
import { notify } from './notifications.js';
import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Post,
  Req,
  Res,
  UnauthorizedException,
  ServiceUnavailableException,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import argon2 from 'argon2';
import {
  confirmPassword,
  passwordChange,
  credentials,
  registration,
  email,
  password,
} from '@shree/contracts';
import { simulation, Database, origin, type Tx } from '../database.js';
import {
  cookieName,
  audit,
  cookie,
  type Context,
  hash,
  member,
  readCookie,
  token,
} from '../common.js';
import { Cart, CartModule } from './cart.js';
const lifetime = 12 * 3600000;
const options = { type: argon2.argon2id, memoryCost: 19456, timeCost: 3, parallelism: 1 } as const;
const dummy = argon2.hash(token(), options);
const invalid = () => new UnauthorizedException('Check your sign-in details.');
@Injectable()
export class Access implements CanActivate {
  constructor(private db: Database) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Context>();
    // Only a signed raw provider event may use the machine-to-machine endpoint.
    if (req.method === 'POST' && req.path === '/api/v1/payments/razorpay/webhook') return true;
    if (
      !['GET', 'HEAD'].includes(req.method) &&
      (req.headers.origin !== origin || req.get('x-shree') !== '1' || !req.is('application/json'))
    )
      throw new ForbiddenException('Invalid request origin or format.');
    const raw = readCookie(req);
    if (raw) {
      const now = new Date();
      const session = await this.db.userSession.findFirst({
        where: {
          sessionTokenHash: hash(raw),
          revokedAt: null,
          expiresAt: { gt: now },
          lastSeenAt: { gt: new Date(+now - 1800000) },
          user: { status: 'ACTIVE' },
        },
        select: {
          id: true,
          lastSeenAt: true,
          user: {
            select: {
              id: true,
              email: true,
              emailVerifiedAt: true,
              customerProfile: { select: { firstName: true } },
              userRoles: {
                select: {
                  assignedAt: true,
                  role: {
                    select: {
                      name: true,
                      rolePermissions: { select: { permission: { select: { key: true } } } },
                    },
                  },
                },
              },
            },
          },
        },
      });
      if (session) {
        const u = session.user;
        // The smoke runner owns a session advisory lock. Losing that connection
        // removes access even when its finally block never ran.
        const roles = u.userRoles.filter((r) => r.role.name !== 'DEMO_SMOKE');
        const testGrant = u.userRoles.find((r) => r.role.name === 'DEMO_SMOKE');
        if (simulation && testGrant && +now - Number(testGrant.assignedAt) < 600000) {
          const leases = await this.db.$queryRaw<{ active: boolean }[]>`SELECT EXISTS (
           SELECT 1 FROM pg_locks WHERE locktype='advisory' AND granted AND mode='ExclusiveLock'
           AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
           AND pid IN (SELECT pid FROM pg_stat_activity WHERE usename='shree_migrator') AND classid=739142 AND objsubid=2 AND objid=hashtext(${u.id}::text)::oid
          ) as active`;
          if (leases[0]?.active) roles.push(testGrant);
        }
        req.actor = {
          id: u.id,
          email: u.email,
          emailVerified: !!u.emailVerifiedAt,
          firstName: u.customerProfile?.firstName ?? '',
          permissions: [
            ...new Set(roles.flatMap((r) => r.role.rolePermissions.map((p) => p.permission.key))),
          ],
        };
        if (+now - Number(session.lastSeenAt) > 60000)
          await this.db.userSession.updateMany({
            where: { id: session.id, revokedAt: null },
            data: { lastSeenAt: now },
          });
      }
    }
    return true;
  }
}
@Injectable()
export class Identity {
  constructor(
    private db: Database,
    private cart: Cart,
  ) {}
  async revoke(t: Tx, req: Context) {
    const raw = readCookie(req);
    if (raw)
      await t.userSession.updateMany({
        where: { sessionTokenHash: hash(raw), revokedAt: null },
        data: { revokedAt: new Date() },
      });
  }
  async authenticate(req: Context, res: Response, body: unknown, register: boolean) {
    const input = register ? registration.parse(body) : credentials.parse(body);
    if (simulation && !input.email.endsWith('@example.invalid'))
      throw new ForbiddenException('Use a synthetic @example.invalid email for this demo.');
    await authAttempt(this.db, register ? 'register' : 'login', input.email);
    const existing = register
      ? null
      : await this.db.user.findUnique({ where: { email: input.email } });
    if (
      !register &&
      (!(await argon2.verify(existing?.passwordHash ?? (await dummy), input.password)) ||
        existing?.status !== 'ACTIVE')
    )
      throw invalid();
    const passwordHash = register ? await argon2.hash(input.password, options) : null;
    const raw = token();
    await this.db.$transaction(async (tx) => {
      let user: { id: string };
      if (passwordHash && 'firstName' in input) {
        user = await tx.user.create({
          data: {
            email: input.email,
            passwordHash,
            status: 'ACTIVE',
            customerProfile: { create: { firstName: String(input.firstName) } },
          },
          select: { id: true },
        });
      } else {
        const updated = await tx.user.updateMany({
          where: { id: existing!.id, passwordHash: existing!.passwordHash, status: 'ACTIVE' },
          data: { lastLoginAt: new Date() },
        });
        if (updated.count !== 1) throw invalid();
        user = { id: existing!.id };
      }
      await this.cart.merge(tx, user.id, readCookie(req, 'sh_cart'));
      await this.revoke(tx, req);
      await tx.userSession.create({
        data: {
          sessionTokenHash: hash(raw),
          userId: user.id,
          lastSeenAt: new Date(),
          expiresAt: new Date(Date.now() + lifetime),
        },
      });
      if (register)
        await notify(tx, user.id, 'account.register', user.id, 'Welcome to Shree Hardware');
      await audit(tx, user.id, register ? 'account.register' : 'account.login', 'User', user.id);
    });
    res.clearCookie(cookieName('sh_cart'), cookie);
    res.cookie(cookieName('sh_session'), raw, { ...cookie, maxAge: lifetime });
    return { signedIn: true };
  }
  async sessionSummary(req: Context) {
    const userId = member(req).id;
    const now = new Date();
    const where = {
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
      lastSeenAt: { gt: new Date(+now - 1800000) },
    };
    const raw = readCookie(req);
    if (!raw) throw invalid();
    const current = hash(raw);
    const [session, others] = await this.db.$transaction([
      this.db.userSession.findFirst({
        where: { ...where, sessionTokenHash: current },
        select: { createdAt: true, expiresAt: true },
      }),
      this.db.userSession.count({ where: { ...where, sessionTokenHash: { not: current } } }),
    ]);
    if (!session) throw invalid();
    return { ...session, others };
  }
  async secure(req: Context, input: { currentPassword: string; newPassword?: string }) {
    const userId = member(req).id;
    const raw = readCookie(req);
    if (!raw) throw invalid();
    const sessionTokenHash = hash(raw);
    await authAttempt(this.db, 'password', userId);
    const existing = await this.db.user.findUnique({
      where: { id: userId, status: 'ACTIVE' },
      select: { passwordHash: true },
    });
    if (
      !existing?.passwordHash ||
      !(await argon2.verify(existing.passwordHash, input.currentPassword))
    )
      throw invalid();
    const next = input.newPassword ? await argon2.hash(input.newPassword, options) : null;
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
      const now = new Date();
      if (
        !(await tx.userSession.findFirst({
          where: {
            userId,
            sessionTokenHash,
            revokedAt: null,
            expiresAt: { gt: now },
            lastSeenAt: { gt: new Date(+now - 1800000) },
            user: { status: 'ACTIVE', passwordHash: existing.passwordHash },
          },
          select: { id: true },
        }))
      )
        throw invalid();
      if (next) {
        await tx.user.update({ where: { id: userId }, data: { passwordHash: next } });
        await tx.passwordReset.deleteMany({ where: { userId } });
        await tx.emailVerification.deleteMany({ where: { userId } });
        await notify(tx, userId, 'account.reset', randomUUID(), 'Account security');
      }
      const { count } = await tx.userSession.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(next ? {} : { sessionTokenHash: { not: sessionTokenHash } }),
        },
        data: { revokedAt: now },
      });
      await audit(tx, userId, next ? 'account.password' : 'account.revokeOthers', 'User', userId);
      return { revoked: count };
    });
  }
  async requestReset(rawAddress: string, send?: (email: string, raw: string) => Promise<void>) {
    if (!send) throw new ServiceUnavailableException('Reset email is not configured.');
    const address = rawAddress.trim().toLowerCase();
    await authAttempt(this.db, 'reset', address);
    const u = await this.db.user.findUnique({ where: { email: address, status: 'ACTIVE' } });
    if (u) {
      const raw = token(),
        data = { tokenHash: hash(raw), expiresAt: new Date(Date.now() + 900000) };
      const issued = await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id=${u.id}::uuid FOR UPDATE`;
        if (
          !(await tx.user.findFirst({
            where: { id: u.id, passwordHash: u.passwordHash, status: 'ACTIVE', email: address },
            select: { id: true },
          }))
        )
          return false;
        await tx.passwordReset.upsert({
          where: { userId: u.id },
          create: { ...data, userId: u.id },
          update: data,
        });
        return true;
      });
      if (issued) await send(address, raw);
    }
    return { received: true };
  }
  async reset(body: unknown) {
    const input = z
      .strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/), password })
      .parse(body);
    const tokenHash = hash(input.token);
    const candidate = await this.db.passwordReset.findFirst({
      where: { tokenHash, expiresAt: { gt: new Date() }, user: { status: 'ACTIVE' } },
      select: { userId: true },
    });
    if (!candidate) throw new UnauthorizedException('Invalid or expired link.');
    const passwordHash = await argon2.hash(input.password, options);
    return this.db.$transaction(async (tx) => {
      // Match password-change lock order before consuming a candidate reset.
      await tx.$queryRaw`SELECT u.id FROM users u JOIN password_resets p ON p.user_id=u.id WHERE p.token_hash=${tokenHash} FOR UPDATE OF u`;
      const [row] = await tx.$queryRaw<
        { user_id: string }[]
      >`DELETE FROM password_resets p USING users u WHERE p.user_id=u.id AND p.token_hash=${tokenHash} AND p.expires_at>now() AND u.status='ACTIVE' RETURNING p.user_id`;
      if (!row) throw new UnauthorizedException('Invalid or expired link.');
      await tx.user.update({
        where: { id: row.user_id },
        data: { passwordHash },
      });
      await tx.userSession.updateMany({
        where: { userId: row.user_id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.emailVerification.deleteMany({ where: { userId: row.user_id } });
      await notify(tx, row.user_id, 'account.reset', randomUUID(), 'Account security');
      await audit(tx, row.user_id, 'account.reset', 'User', row.user_id);
      return { changed: true };
    });
  }
}
@Controller('auth')
@Throttle({ default: { limit: 8, ttl: 60000 } })
class AuthController {
  constructor(
    private service: Identity,
    private verification: Verification,
    private db: Database,
  ) {}
  @Post('register') register(
    @Req() req: Context,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    return this.service.authenticate(req, res, body, true);
  }
  @Post('login') login(
    @Req() req: Context,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    return this.service.authenticate(req, res, body, false);
  }
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @Get('sessions')
  sessions(@Req() req: Context) {
    return this.service.sessionSummary(req);
  }
  @Post('sessions/revoke-others') revokeOthers(@Req() req: Context, @Body() body: unknown) {
    member(req);
    return this.service.secure(req, confirmPassword.parse(body));
  }
  @Post('password') async passwordChange(
    @Req() req: Context,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    member(req);
    const result = await this.service.secure(req, passwordChange.parse(body));
    res.clearCookie(cookieName('sh_session'), cookie);
    return result;
  }
  @Post('logout') async logout(@Req() req: Context, @Res({ passthrough: true }) res: Response) {
    await this.service.revoke(this.db, req);
    res.clearCookie(cookieName('sh_session'), cookie);
    return { signedIn: false };
  }
  @Post('verification/request') verificationRequest(@Req() req: Context, @Body() body: unknown) {
    const actor = member(req);
    z.strictObject({}).parse(body);
    return this.verification.request(actor.id);
  }
  @Post('verification/confirm') confirm(@Req() req: Context, @Body() body: unknown) {
    return this.verification.confirm(member(req).id, confirmEmail.parse(body).token);
  }
  @Post('reset/request') request(@Body() body: unknown) {
    return this.service.requestReset(z.strictObject({ email }).parse(body).email);
  }
  @Post('reset') reset(@Body() body: unknown) {
    return this.service.reset(body);
  }
}
@Controller()
class ProfileController {
  @Get('me') me(@Req() req: Context) {
    return member(req);
  }
}
@Module({
  controllers: [AuthController, ProfileController],
  imports: [CartModule],
  providers: [Identity, Verification],
  exports: [Identity],
})
export class IdentityModule {}
