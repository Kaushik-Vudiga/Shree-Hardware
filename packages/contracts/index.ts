import { z } from 'zod';
export type ResponseBody<T> =
  { data: T; requestId: string } | { error: { code: string; message: string }; requestId: string };
export type Health = { status: 'ok' };
export const email = z.email().max(320).toLowerCase();
export const password = z.string().min(12).max(128);
export const credentials = z.strictObject({ email, password });
export const name = z.string().trim().min(1).max(100);
export const registration = credentials.extend({ firstName: name, consent: z.literal(true) });
export type Member = { id: string; email: string; firstName: string; permissions: string[] };
export const id = z.uuid();
