import { cache } from 'react';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { ResponseBody, Member } from '@shree/contracts';
export const demo =
  process.env.NODE_ENV === 'development' &&
  process.env.SHREE_DEMO_WEB === 'isolated' &&
  process.env.SHREE_DEMO === 'local-only';
export async function get<T>(path: string): Promise<T> {
  const jar = await cookies();
  const cookie = ['sh_cart', 'sh_session']
    .map((k) => (demo ? 'demo_' + k : k))
    .map((k) => k + '=' + (jar.get(k)?.value ?? ''))
    .join('; ');
  const response = await fetch(
    (demo ? 'http://127.0.0.1:4100' : 'http://127.0.0.1:4000') + '/api/v1/' + path,
    {
      headers: { cookie },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    },
  );
  if (response.status === 404) notFound();
  if (response.status === 401 && path === 'me') return null as T;
  const data: ResponseBody<T> = await response.json();
  if ('error' in data) throw new Error(data.error.code);
  return data.data;
}
// Request-scoped only. The layout, shell and page share one identity lookup per render.
export const me = cache(() => get<Member | null>('me'));
