import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Alert, Badge, Breadcrumbs } from '@shree/ui';
import type { SessionSummary } from '@shree/contracts';
import { me, get } from '../../../lib/server';
import { Logout } from '../../../components/access';
import { Profile } from '../../../components/customer';
import { Security } from './security';

export default async function Settings() {
  const user = await me();
  if (!user) redirect('/login');

  let session: SessionSummary | null = null;
  let sessionFailed = false;
  try {
    session = await get<SessionSummary>('auth/sessions');
  } catch {
    sessionFailed = true;
  }

  const when = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Account', href: '/account' },
          { label: 'Profile and security' },
        ]}
      />
      <div className="between heading account-heading">
        <h1>Profile and security</h1>
        <Link href="/account" className="gold">
          ← Account
        </Link>
      </div>

      <div className="columns">
        <section className="panel stack" aria-label="Personal details">
          <h2>Personal details</h2>
          <dl className="summary-list">
            <div className="summary-row">
              <dt>First name</dt>
              <dd>{user.firstName}</dd>
            </div>
            <div className="summary-row">
              <dt>Email</dt>
              <dd className="checkout-email">{user.email}</dd>
            </div>
            <div className="summary-row">
              <dt>Verification</dt>
              <dd>
                <Badge tone={user.emailVerified ? 'success' : 'warning'}>
                  {user.emailVerified ? 'Email verified' : 'Email unverified'}
                </Badge>
              </dd>
            </div>
          </dl>
          {!user.emailVerified && (
            <small className="summary-note">
              Email verification delivery is disabled in this local environment.
            </small>
          )}
          <Profile name={user.firstName} />
          <div className="account-quick-links">
            <Link href="/account/addresses" className="outline">
              Address defaults
            </Link>
            <Link href="/account/wishlist" className="outline">
              Wishlist
            </Link>
          </div>
          <div className="row account-text-links">
            <Link href="/support" className="gold">
              Support
            </Link>
            <Link href="/policies" className="gold">
              Policy availability
            </Link>
          </div>
        </section>

        <section className="panel stack" aria-label="Sign-in security">
          <h2>Sign-in security</h2>
          {sessionFailed || !session ? (
            <Alert tone="error" title="Session summary unavailable">
              Unable to load active session details right now. Password change and sign-out remain
              available below.
            </Alert>
          ) : (
            <>
              <dl className="summary-list">
                <div className="summary-row">
                  <dt>Started</dt>
                  <dd className="summary-amount">{when(session.createdAt)} IST</dd>
                </div>
                <div className="summary-row">
                  <dt>Expires by</dt>
                  <dd className="summary-amount">{when(session.expiresAt)} IST</dd>
                </div>
                <div className="summary-row">
                  <dt>Other active sessions</dt>
                  <dd>
                    <Badge tone={session.others > 0 ? 'warning' : 'neutral'}>{session.others}</Badge>
                  </dd>
                </div>
              </dl>
              <small className="summary-note">
                Sessions also expire automatically after 30 minutes of inactivity.
              </small>
            </>
          )}
          <Security others={session?.others ?? 0} />
          <Logout />
        </section>
      </div>
    </div>
  );
}
