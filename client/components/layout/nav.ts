import {
  LayoutDashboardIcon,
  PlusCircleIcon,
  TicketIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/api';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  // Omitted = visible to everyone.
  roles?: readonly Role[];
}

export const NAV_ITEMS: NavItem[] = [
  { title: 'Tickets', href: '/tickets', icon: TicketIcon },
  { title: 'New ticket', href: '/tickets/new', icon: PlusCircleIcon },
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboardIcon,
    roles: ['manager', 'admin'],
  },
  {
    title: 'Users',
    href: '/users',
    icon: UsersIcon,
    roles: ['manager', 'admin'],
  },
];

export const isNavActive = (pathname: string, href: string) =>
  href === '/tickets'
    ? pathname === href ||
      (pathname.startsWith('/tickets/') && pathname !== '/tickets/new')
    : pathname === href || pathname.startsWith(`${href}/`);
