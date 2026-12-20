import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { SessionSummary } from '@shree/contracts';
import { me, get } from '../../../lib/server';
import { Logout } from '../../../components/access';
import { Profile } from '../../../components/customer';
import { Security } from './security';
export default async function Settings() {
  const user = await me();
  if (!user) redirect('/login');
  const session = await get<SessionSummary>('auth/sessions');
  const when = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  return (
    <div className="stack">
      <Link href="/account" className="gold">
        ← Account
      </Link>
      <h1>Profile and security</h1>
      <div className="columns">
        <section className="panel stack">
          <h2>Personal details</h2>
          <strong>{user.firstName}</strong>
          <p style={{ overflowWrap: 'anywhere' }}>{user.email}</p>
          <p>
            {user.emailVerified
              ? 'Email verified'
              : 'Email unverified · Verification delivery is disabled.'}
          </p>
          <Profile name={user.firstName} />
          <Link href="/account/addresses" className="outline">
            Address defaults
          </Link>
          <Link href="/account/wishlist" className="outline">
            Wishlist
          </Link>
          <Link href="/support" className="gold">
            Support
          </Link>
          <Link href="/policies" className="gold">
            Policy availability
          </Link>
        </section>
        <section className="panel stack">
          <h2>Sign-in security</h2>
          <p>
            This session started {when(session.createdAt)} IST. It expires by{' '}
            {when(session.expiresAt)} IST or after 30 minutes of inactivity.
          </p>
          <strong>Other active sessions · {session.others}</strong>
          <Security others={session.others} />
          <Logout />
        </section>
      </div>
    </div>
  );
}
