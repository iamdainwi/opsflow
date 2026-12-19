import {
  SettingsIcon,
  ShieldIcon,
  BellIcon,
  ListChecksIcon,
  ClipboardIcon,
  BookIcon,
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
  { title: 'Requests', href: '/tickets', icon: TicketIcon },
  { title: 'Service catalog', href: '/tickets/new', icon: PlusCircleIcon },
  {
    title: 'My approvals',
    href: '/tickets?queue=review',
    icon: ListChecksIcon,
    roles: ['manager', 'admin'],
  },
  {
    title: 'Assigned to me',
    href: '/tickets?mine=1',
    icon: ClipboardIcon,
    roles: ['manager', 'admin'],
  },
  { title: 'Notifications', href: '/notifications', icon: BellIcon },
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
  {
    title: 'Workspace settings',
    href: '/settings',
    icon: SettingsIcon,
    roles: ['admin'],
  },
  { title: 'Security', href: '/security', icon: ShieldIcon },
  { title: 'Help', href: '/help', icon: BookIcon },
];

export const isNavActive = (pathname: string, href: string) =>
  href === '/tickets'
    ? pathname === href ||
      (pathname.startsWith('/tickets/') && pathname !== '/tickets/new')
    : pathname === href || pathname.startsWith(`${href}/`);
