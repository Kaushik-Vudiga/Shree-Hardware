export type ResponseBody<T> =
  { data: T; requestId: string } | { error: { code: string; message: string }; requestId: string };
export type Health = { status: 'ok' };
