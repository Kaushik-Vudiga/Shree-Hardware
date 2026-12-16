import { randomUUID } from 'node:crypto';
import { origin } from '../src/database.js';
export function client(base: string) {
  let cookie = '';
  async function call(
    path: string,
    body?: unknown,
    method = body ? 'POST' : 'GET',
    custom = cookie,
    site = origin as string,
  ) {
    const r = await fetch(base + '/api/v1/' + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-shree': '1', origin: site, cookie: custom },
      body: JSON.stringify(body),
    });
    for (const v of r.headers.getSetCookie()) {
      const pair = v.split(';')[0];
      cookie = [
        ...cookie.split('; ').filter((c) => c && !c.startsWith(pair.split('=')[0] + '=')),
        pair,
      ].join('; ');
    }
    const json = await r.json();
    return { status: r.status, data: json.data, error: json.error, headers: r.headers };
  }
  const details = {
    firstName: 'Test',
    email: randomUUID() + '@example.invalid',
    password: randomUUID(),
    consent: true,
  };
  return { call, details, cookie: () => cookie, register: () => call('auth/register', details) };
}
