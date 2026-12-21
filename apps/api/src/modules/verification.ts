import {
  HttpException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { audit, hash, token } from '../common.js';
import { Database } from '../database.js';
type Mailer = (address: string, secret: string) => Promise<void>;

export async function authAttempt(
  db: Database,
  action: 'login' | 'register' | 'reset' | 'verify' | 'resend' | 'password',
  principal: string,
) {
  const bucket = hash(action + '\0' + principal);
  const [result] = await db.$queryRaw<
    { ok: boolean }[]
  >`SELECT public.take_auth_attempt(${bucket}::text) AS ok`;
  if (!result.ok) throw new HttpException('Too many requests.', 429);
}

@Injectable()
export class Verification {
  constructor(private db: Database) {}
  async request(userId: string, send?: Mailer) {
    if (!send) throw new ServiceUnavailableException('Verification email is not configured.');
    await authAttempt(this.db, 'resend', userId);
    const secret = token();
    const address = await this.db.$transaction(async (tx) => {
      const [account] = await tx.$queryRaw<
        { email: string | null }[]
      >`SELECT public.issue_email_verification(${userId}::uuid,${hash(secret)}::text) AS email`;
      if (!account.email) return;
      await audit(tx, userId, 'account.verify.request', 'User', userId);
      return account.email;
    });
    if (address) {
      try {
        await send(address, secret);
      } catch {
        await this.db.emailVerification.deleteMany({ where: { userId, tokenHash: hash(secret) } });
        throw new ServiceUnavailableException('Verification unavailable. Try again later.');
      }
    }
    return { received: true };
  }
  async confirm(userId: string, secret: string) {
    await authAttempt(this.db, 'verify', userId);
    return this.db.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<
        { ok: boolean }[]
      >`SELECT public.consume_email_verification(${userId}::uuid,${hash(secret)}::text) AS ok`;
      if (!row.ok) throw new UnauthorizedException('Invalid or expired link.');
      await audit(tx, userId, 'account.verified', 'User', userId);
      return { verified: true };
    });
  }
}
