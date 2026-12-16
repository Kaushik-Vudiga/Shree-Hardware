import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { ResponseBody, Member } from '@shree/contracts';
export async function get<T>(path: string): Promise<T> {
  const jar = await cookies();
  const cookie = ['sh_cart', 'sh_session']
    .map((k) => k + '=' + (jar.get(k)?.value ?? ''))
    .join('; ');
  const response = await fetch('http://127.0.0.1:4000/api/v1/' + path, {
    headers: { cookie },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404) notFound();
  if (response.status === 401 && path === 'me') return null as T;
  const data: ResponseBody<T> = await response.json();
  if ('error' in data) throw new Error(data.error.code);
  return data.data;
}
export const me = () => get<Member | null>('me');
