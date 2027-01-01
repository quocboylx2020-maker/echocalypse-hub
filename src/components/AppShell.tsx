import type { ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { NAV_ITEMS, type TabKey } from './navItems';
import styles from './AppShell.module.css';

export function AppShell({
  activeTab,
  onSelectTab,
  children,
}: {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  children: ReactNode;
}) {
  const {
    data,
    storageWarning,
    isUsingLocalData,
    overriddenFiles,
    syncBackToRemoteWeb,
  } = useHubData();

  const iconUrl = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}icons/icon-192.png`;

  const handleResetToWeb = async () => {
    const confirmed = window.confirm(
      'Đồng bộ lại theo dữ liệu gốc trên web (public/data/*.json)? Hệ thống sẽ tự lưu 1 bản sao lưu an toàn vào trình duyệt trước khi làm mới.'
    );
    if (!confirmed) return;
    await syncBackToRemoteWeb();
  };

  return (
    <div className={styles.layout}>
      {/* Desktop Left Sidebar — Rasparta Awakener Terminal */}
      <aside className={styles.sidebar} aria-label="Điều hướng chính">
        <div className={styles.brandBox}>
          <img
            src={iconUrl}
            alt="Scarlet Covenant Echo Crystal"
            className={styles.brandIcon}
          />
          <div>
            <div className={styles.brandTitle}>EchoHub</div>
            <div className={styles.brandSub}>Scarlet Covenant · Global</div>
          </div>
        </div>

        {data && (
          <div className={styles.accountMini}>
            <div className={styles.miniHeader}>Hồ sơ Awakener</div>
            <div className={styles.miniRow}>
              <span>Máy chủ</span>
              <strong className={styles.globalTag}>
                {data.account.server_region} ({data.account.platform_list.join(' · ')})
              </strong>
            </div>
            <div className={styles.miniRow}>
              <span>Cấp / Lực chiến</span>
              <strong className="mono-num">
                Lv.{data.account.player_level ?? '?'} ·{' '}
                {data.account.current_cp
                  ? `${(data.account.current_cp / 1_000_000).toFixed(2)}M`
                  : 'Chưa nhập'}
              </strong>
            </div>
            <div className={styles.miniRow}>
              <span>Hạn mức còn</span>
              <strong
                className="mono-num"
                style={{ color: 'var(--accent-emerald)' }}
              >
                {Math.max(
                  0,
                  data.account.budget_vnd_monthly -
                    data.account.spent_vnd_current_month
                ).toLocaleString('vi-VN')}{' '}
                ₫
              </strong>
            </div>
            <div className={styles.miniRow}>
              <span>Joint Bills tồn</span>
              <strong
                className="mono-num"
                style={{ color: 'var(--accent-gold-bright)' }}
              >
                {data.account.owned_joint_bills} JB
              </strong>
            </div>
          </div>
        )}

        <nav className={styles.sideNav}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                id={`nav-desktop-${item.key}`}
                type="button"
                aria-current={active ? 'page' : undefined}
                className={`${styles.sideNavBtn} ${active ? styles.sideNavActive : ''}`}
                onClick={() => onSelectTab(item.key)}
              >
                <Icon
                  size={17}
                  color={active ? 'var(--accent-gold-bright)' : undefined}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.syncIndicator}>
            <span
              className={`${styles.dot} ${isUsingLocalData ? styles.dotLocal : styles.dotRemote}`}
            />
            <span>
              {isUsingLocalData
                ? `Đang dùng bản cục bộ (${overriddenFiles.length} file)`
                : 'Khớp dữ liệu gốc trên Web'}
            </span>
          </div>
          {isUsingLocalData && (
            <button
              type="button"
              id="btn-sidebar-reset-remote"
              className="btn btn-sm btn-ghost"
              style={{ width: '100%', marginTop: '8px' }}
              onClick={() => void handleResetToWeb()}
            >
              <RefreshCw size={13} />
              Đồng bộ lại bản Web
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={styles.mainWrapper}>
        {/* Mobile Sticky Top Header */}
        <header className={styles.mobileHeader}>
          <div className={styles.mobileBrand}>
            <img
              src={iconUrl}
              alt="EchoHub"
              className={styles.mobileBrandIcon}
            />
            <div>
              <div className={styles.mobileTitle}>EchoHub · Scarlet</div>
              <div className={styles.mobileMeta}>
                {data?.account.current_cp
                  ? `LV.${data.account.player_level ?? '?'} · CP ${data.account.current_cp.toLocaleString('vi-VN')}`
                  : 'GLOBAL · ANDROID & STEAM'}
              </div>
            </div>
          </div>
          <span
            className={`${styles.mobileSyncPill} ${isUsingLocalData ? styles.pillLocal : styles.pillWeb}`}
          >
            {isUsingLocalData ? 'Cục bộ' : 'Web'}
          </span>
        </header>

        {/* Storage Quota / Private Mode Warning */}
        {storageWarning && (
          <div
            className={styles.localBanner}
            style={{
              background: 'rgba(204, 41, 54, 0.16)',
              borderColor: 'rgba(204, 41, 54, 0.35)',
            }}
            role="alert"
          >
            <div className={styles.localBannerText}>
              <AlertTriangle
                size={14}
                style={{ verticalAlign: 'text-bottom', marginRight: '6px' }}
              />
              {storageWarning}
            </div>
          </div>
        )}

        {/* Local Override Banner */}
        {isUsingLocalData && (
          <div className={styles.localBanner} role="status">
            <div className={styles.localBannerText}>
              <strong>Đang dùng bản cục bộ:</strong> Bạn đã chỉnh sửa hoặc nhập{' '}
              <code>{overriddenFiles.join(', ')}</code> trên trình duyệt này.
              Khi vừa push dữ liệu mới lên GitHub Pages, bấm nút bên phải để nạp
              lại bản gốc trên web.
            </div>
            <button
              type="button"
              id="btn-banner-sync-web"
              className="btn btn-sm btn-amber"
              onClick={() => void handleResetToWeb()}
            >
              <RefreshCw size={14} />
              Đồng bộ lại theo dữ liệu gốc trên web
            </button>
          </div>
        )}

        <main className={styles.mainContent}>{children}</main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav className={styles.bottomNav} aria-label="Điều hướng di động">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              id={`nav-mobile-${item.key}`}
              type="button"
              aria-current={active ? 'page' : undefined}
              className={`${styles.bottomNavBtn} ${active ? styles.bottomNavActive : ''}`}
              onClick={() => onSelectTab(item.key)}
            >
              <Icon
                size={18}
                color={active ? 'var(--accent-gold-bright)' : undefined}
              />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
