import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  Heart,
  HelpCircle,
  Layers,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingCart,
  Warehouse,
} from 'lucide-react';
import { Badge, Breadcrumbs } from '@shree/ui';
import { me } from '../../lib/server';
import { Logout } from '../../components/access';

const accountLinks = [
  {
    href: '/account/profile',
    title: 'Profile and security',
    description: 'Edit your name, check session details, and change your password.',
    icon: ShieldCheck,
  },
  {
    href: '/account/addresses',
    title: 'Saved addresses',
    description: 'Manage delivery addresses, default selections, and PIN coverage checks.',
    icon: MapPin,
  },
  {
    href: '/account/orders',
    title: 'Orders and notifications',
    description: 'Review order history, payment status, tracking, and account notices.',
    icon: Package,
  },
  {
    href: '/account/wishlist',
    title: 'Wishlist',
    description: 'View and manage saved products and selling units.',
    icon: Heart,
  },
  {
    href: '/cart',
    title: 'Review cart',
    description: 'Check cart items, quantities, and current server subtotal.',
    icon: ShoppingCart,
  },
  {
    href: '/wholesale',
    title: 'Wholesale account',
    description: 'Check trade application status, approved tiers, and RFQs.',
    icon: Layers,
  },
  {
    href: '/support',
    title: 'Support',
    description: 'View store contact availability and policy notices.',
    icon: HelpCircle,
  },
];

export default async function Account() {
  const u = await me();
  if (!u) redirect('/login');

  return (
    <div className="stack">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Account' }]} />

      <section className="panel account-hero" aria-label="Account summary">
        <div className="stack-tight account-hero-info">
          <div className="account-name-row">
            <h1>{u.firstName}</h1>
            <Badge tone={u.emailVerified ? 'success' : 'warning'}>
              {u.emailVerified ? 'Email verified' : 'Email unverified'}
            </Badge>
          </div>
          <p className="account-email">{u.email}</p>
        </div>
        <div className="account-hero-actions">
          {u.permissions.length > 0 && (
            <Link href="/admin" className="action row">
              <Warehouse size={18} aria-hidden />
              <span>Admin workspace</span>
            </Link>
          )}
          <Logout />
        </div>
      </section>

      <section aria-label="Account sections">
        <div className="account-grid">
          {accountLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link href={item.href} key={item.href} className="panel account-card">
                <div className="account-card-head">
                  <Icon size={20} aria-hidden className="gold" />
                  <h2>{item.title}</h2>
                  <ArrowRight size={16} aria-hidden className="account-card-arrow" />
                </div>
                <p>{item.description}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
