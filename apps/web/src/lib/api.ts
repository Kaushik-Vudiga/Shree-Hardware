import type { ResponseBody } from '@shree/contracts';
export async function send<T>(path: string, body: unknown = {}, method = 'POST'): Promise<T> {
  const result = await fetch('/api/v1/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Shree': '1' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  const json: ResponseBody<T> | null = await result?.json().catch(() => null);
  if (!result || !json)
    throw new Error('Connection interrupted. Refresh to check the result before retrying.');
  if ('error' in json) throw new Error(json.error.message);
  return json.data;
}
