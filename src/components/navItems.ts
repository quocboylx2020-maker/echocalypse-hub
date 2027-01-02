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
  group: 'Chiến thuật' | 'Kinh tế & Tin' | 'Hệ thống';
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    key: 'dashboard',
    group: 'Chiến thuật',
    label: 'Tổng quan',
    shortLabel: 'Tổng quan',
    icon: LayoutDashboard,
  },
  {
    key: 'roster',
    group: 'Chiến thuật',
    label: 'Kho tướng & CP',
    shortLabel: 'Tướng & CP',
    icon: ShieldAlert,
  },
  {
    key: 'teams',
    group: 'Chiến thuật',
    label: 'Đội hình 6 ô',
    shortLabel: 'Đội hình',
    icon: Swords,
  },
  {
    key: 'topup',
    group: 'Kinh tế & Tin',
    label: 'Gói nạp & ROI',
    shortLabel: 'Gói nạp',
    icon: Calculator,
  },
  {
    key: 'news',
    group: 'Kinh tế & Tin',
    label: 'Tin tức & Code',
    shortLabel: 'Tin & Code',
    icon: Newspaper,
  },
  {
    key: 'sync',
    group: 'Hệ thống',
    label: 'Đồng bộ & AI',
    shortLabel: 'Đồng bộ',
    icon: DatabaseBackup,
  },
];
