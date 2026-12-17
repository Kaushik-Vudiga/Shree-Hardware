import { redirect } from 'next/navigation';
import { me } from '../../lib/server';

import { Logout } from '../../components/access';
import Link from 'next/link';
export default async function Account() {
  const u = await me();
  if (!u) redirect('/login');
  return (
    <div className="auth panel stack">
      <h1>{u.firstName}</h1>
      <p>{u.email}</p>
      <small>
        Account ID <span>{u.id}</span>
      </small>
      {u.permissions.length > 0 && (
        <Link href="/admin" className="action">
          Admin workspace
        </Link>
      )}
      <Link href="/cart" className="outline">
        Review cart
      </Link>
      <Link href="/wholesale" className="outline">
        Wholesale account
      </Link>
      <Link href="/account/wishlist" className="outline">
        Wishlist
      </Link>
      <Link href="/account/profile" className="outline">
        Profile and security
      </Link>
      <Link href="/support" className="outline">
        Support
      </Link>
      <Link href="/account/addresses" className="outline">
        Saved addresses
      </Link>
      <Link className="outline" href="/account/orders">
        Orders and notifications
      </Link>
      <Logout />
    </div>
  );
}
