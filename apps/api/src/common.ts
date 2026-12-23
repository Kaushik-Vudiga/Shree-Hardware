import {
  Catch,
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
  type ExceptionFilter,
  type ArgumentsHost,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { map } from 'rxjs';
import { ZodError } from 'zod';
import type { Member } from '@shree/contracts';
import { simulation, type Tx } from './database.js';
import { Prisma } from './generated/prisma/client.js';
export type Context = Request & { actor?: Member; requestId: string };
export function member(req: Context, ...required: string[]) {
  if (!req.actor) throw new UnauthorizedException('Sign in to continue.');
  if (!required.every((p) => req.actor!.permissions.includes(p)))
    throw new ForbiddenException('Permission required.');
  return req.actor;
}
export const token = () => randomBytes(32).toString('hex');
export const hash = (raw: string) => createHash('sha256').update(raw).digest('hex');
export const cookie = { httpOnly: true, sameSite: 'lax', secure: true, path: '/' } as const;
export const cookieName = (key: string) => (simulation ? 'demo_' + key : key);
export function readCookie(req: Context, key = 'sh_session'): string | undefined {
  const value = req.cookies[cookieName(key)];
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}
export async function audit(
  tx: Tx,
  actorUserId: string,
  action: string,
  entityType: string,
  entityId: string,
) {
  await tx.auditLog.create({ data: { actorUserId, action, entityType, entityId } });
}
@Catch()
export class Errors implements ExceptionFilter {
  catch(err: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp(),
      req = http.getRequest<Context>(),
      res = http.getResponse<Response>();
    let status = 500,
      message = 'Request failed. Try again.',
      code = 'INTERNAL';
    if (err instanceof ZodError) {
      status = 400;
      code = 'INVALID';
      message = 'Check ' + (err.issues[0]?.path.join('.') || 'the submitted fields') + '.';
    } else if (err instanceof HttpException) {
      status = err.getStatus();
      code = 'HTTP_' + status;
      message =
        status === 400
          ? 'Invalid request body.'
          : status === 429
            ? 'Too many requests. Try later.'
            : status === 404
              ? 'Record not found.'
              : err.message;
    } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (['P2002', 'P2034', 'P2003'].includes(err.code)) {
        status = 409;
        code = 'CONFLICT';
        message = 'The record changed or already exists. Review and retry.';
      } else if (err.code === 'P2025') {
        status = 404;
        code = 'MISSING';
        message = 'Record not found.';
      }
    }
    if (status === 500)
      console.error(
        JSON.stringify({
          requestId: req.requestId,
          kind: err instanceof Error ? err.name : 'Unknown',
          code: err instanceof Prisma.PrismaClientKnownRequestError ? err.code : undefined,
        }),
      );
    res.status(status).json({ error: { code, message }, requestId: req.requestId });
  }
}
@Injectable()
export class Envelope implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler) {
    const { requestId } = ctx.switchToHttp().getRequest<Context>();
    return next.handle().pipe(map((data) => ({ data, requestId })));
  }
}
