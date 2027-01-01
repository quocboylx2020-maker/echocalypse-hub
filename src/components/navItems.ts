import {
  Calculator,
  DatabaseBackup,
  LayoutDashboard,
  Newspaper,
  ShieldAlert,
  Swords,
} from 'lucide-react';

export type TabKey =
  | 'dashboard'
  | 'roster'
  | 'teams'
  | 'topup'
  | 'news'
  | 'sync';

export interface NavItemConfig {
  key: TabKey;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    key: 'dashboard',
    label: 'Tổng quan',
    shortLabel: 'Tổng quan',
    icon: LayoutDashboard,
  },
  {
    key: 'roster',
    label: 'Kho tướng & CP Audit',
    shortLabel: 'CP Audit',
    icon: ShieldAlert,
  },
  {
    key: 'teams',
    label: 'Xây dựng Đội hình',
    shortLabel: 'Đội hình',
    icon: Swords,
  },
  {
    key: 'topup',
    label: 'Tối ưu Gói nạp',
    shortLabel: 'Gói nạp',
    icon: Calculator,
  },
  {
    key: 'news',
    label: 'Bản tin & Gift Code',
    shortLabel: 'Tin & Code',
    icon: Newspaper,
  },
  {
    key: 'sync',
    label: 'Đồng bộ & Antigravity',
    shortLabel: 'Đồng bộ',
    icon: DatabaseBackup,
  },
];
