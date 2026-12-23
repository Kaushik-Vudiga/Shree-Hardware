'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Bell,
  BriefcaseBusiness,
  ChartColumn,
  FileText,
  History,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShieldAlert,
  Ticket,
  Truck,
  UserCheck,
  Users,
  Undo2,
  Warehouse,
} from 'lucide-react';

const iconMap = {
  dashboard: LayoutDashboard,
  products: Package,
  orders: Truck,
  inventory: Warehouse,
  customers: Users,
  wholesale: BriefcaseBusiness,
  quotations: FileText,
  promotions: Ticket,
  reports: ChartColumn,
  returns: Undo2,
  payments: ShieldAlert,
  refunds: Receipt,
  diagnostics: Activity,
  audit: History,
  staff: UserCheck,
  configuration: Settings,
  notifications: Bell,
} as const;

export type AdminIconKey = keyof typeof iconMap;

export type AdminNavItem = {
  name: string;
  href: string;
  icon: AdminIconKey;
};

export function AdminNavLinks({ items }: { items: AdminNavItem[] }) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const Icon = iconMap[item.icon];
        const active =
          item.href === '/admin'
            ? pathname === '/admin'
            : pathname === item.href || pathname.startsWith(item.href + '/');
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={active ? 'page' : undefined}
            className={active ? 'row admin-nav-active' : 'row'}
          >
            <Icon aria-hidden="true" size={20} />
            <span>{item.name}</span>
          </Link>
        );
      })}
    </>
  );
}
