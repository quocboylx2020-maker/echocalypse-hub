import { useMemo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { NAV_ITEMS, type NavItemConfig, type TabKey } from './navItems';
import styles from './AppShell.module.css';

const GROUPS: Array<NavItemConfig['group']> = [
  'Chiến thuật',
  'Kinh tế & Tin',
  'Hệ thống',
];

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

  const unredeemedCodesCount = useMemo(() => {
    if (!data) return 0;
    return data.news.items.filter(
      (n) =>
        n.category === 'Gift Code' &&
        n.gift_code &&
        n.server_scope === 'Global' &&
        n.verified_status !== 'expired' &&
        !data.account.redeemed_codes.includes(n.gift_code)
    ).length;
  }, [data]);

  const currentNav =
    NAV_ITEMS.find((x) => x.key === activeTab) || NAV_ITEMS[0];

  const handleResetToWeb = async () => {
    const confirmed = window.confirm(
      'Đồng bộ lại theo dữ liệu gốc trên web (public/data/*.json)? Hệ thống sẽ tự lưu 1 bản sao lưu an toàn trước khi làm mới.'
    );
    if (!confirmed) return;
    await syncBackToRemoteWeb();
  };

  return (
    <div className={styles.layout}>
      {/* Desktop Left Sidebar */}
      <aside className={styles.sidebar} aria-label="Điều hướng chính">
        <div className={styles.brandBox}>
          <img
            src={iconUrl}
            alt="EchoHub"
            className={styles.brandIcon}
          />
          <div>
            <div className={styles.brandTitle}>EchoHub</div>
            <div className={styles.brandSub}>Echocalypse Global</div>
          </div>
        </div>

        <nav className={styles.sideNav}>
          {GROUPS.map((grp) => {
            const items = NAV_ITEMS.filter((i) => i.group === grp);
            return (
              <div key={grp} className={styles.navGroup}>
                <div className={styles.navGroupLabel}>{grp}</div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  const showCodeCount =
                    item.key === 'news' && unredeemedCodesCount > 0;
                  return (
                    <button
                      key={item.key}
                      id={`nav-desktop-${item.key}`}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      className={`${styles.sideNavBtn} ${active ? styles.sideNavActive : ''}`}
                      onClick={() => onSelectTab(item.key)}
                    >
                      <span className={styles.sideNavLeft}>
                        <Icon
                          size={16}
                          color={active ? '#ff8c90' : undefined}
                        />
                        <span>{item.label}</span>
                      </span>
                      {showCodeCount && (
                        <span className={styles.navCountBadge}>
                          {unredeemedCodesCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {data && (
          <div className={styles.accountCard}>
            <div className={styles.miniRow}>
              <span>Awakener</span>
              <strong className="mono-num">
                Lv.{data.account.player_level ?? '?'} ·{' '}
                {data.account.current_cp
                  ? `${(data.account.current_cp / 1_000_000).toFixed(2)}M CP`
                  : 'Chưa nhập'}
              </strong>
            </div>
            <div className={styles.miniRow}>
              <span>Ngân sách còn</span>
              <strong
                className="mono-num"
                style={{ color: 'var(--accent-emerald-bright)' }}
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
              <span>Joint Bills</span>
              <strong
                className="mono-num"
                style={{ color: 'var(--accent-gold-bright)' }}
              >
                {data.account.owned_joint_bills} JB
              </strong>
            </div>
          </div>
        )}

        <div className={styles.sidebarFooter}>
          <div className={styles.syncIndicator}>
            <span
              className={`${styles.dot} ${isUsingLocalData ? styles.dotLocal : styles.dotRemote}`}
            />
            <span>
              {isUsingLocalData
                ? `Bản cục bộ (${overriddenFiles.length} file)`
                : 'Khớp dữ liệu gốc trên Web'}
            </span>
          </div>
          {isUsingLocalData && (
            <button
              type="button"
              id="btn-sidebar-reset-remote"
              className="btn btn-sm btn-ghost"
              style={{ width: '100%', marginTop: '6px' }}
              onClick={() => void handleResetToWeb()}
            >
              <RefreshCw size={12} />
              Khôi phục bản Web
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={styles.mainWrapper}>
        {/* Desktop Sticky Top Bar */}
        <header className={styles.desktopTopbar}>
          <div className={styles.topbarBreadcrumb}>
            <span className={styles.topbarRoot}>{currentNav.group}</span>
            <span className={styles.topbarSep}>/</span>
            <span className={styles.topbarCurrent}>{currentNav.label}</span>
          </div>

          <div className={styles.topbarRight}>
            {data && (
              <>
                <span className={styles.topbarChip}>
                  <span
                    className={styles.dot}
                    style={{ background: 'var(--accent-emerald)' }}
                  />
                  Server {data.account.server_region} ·{' '}
                  {data.account.platform_list.join(' / ')}
                </span>
                <span className={`${styles.topbarChip} mono-num`}>
                  Tỷ giá: {data.account.exchange_rate_usd_vnd.toLocaleString('vi-VN')} ₫/$
                </span>
              </>
            )}
          </div>
        </header>

        {/* Mobile Compact Sticky Header */}
        <header className={styles.mobileHeader}>
          <div className={styles.mobileBrand}>
            <img
              src={iconUrl}
              alt="EchoHub"
              className={styles.mobileBrandIcon}
            />
            <div>
              <div className={styles.mobileTitle}>{currentNav.label}</div>
              <div className={styles.mobileMeta}>
                {data?.account.current_cp
                  ? `Lv.${data.account.player_level ?? '?'} · ${(data.account.current_cp / 1_000_000).toFixed(2)}M CP`
                  : 'Global · Android & Steam'}
              </div>
            </div>
          </div>
          <span
            className={`${styles.mobileSyncPill} ${isUsingLocalData ? styles.pillLocal : styles.pillWeb}`}
          >
            {isUsingLocalData ? 'Cục bộ' : 'Web'}
          </span>
        </header>

        {/* Storage Quota Warning */}
        {storageWarning && (
          <div
            className={styles.localBanner}
            style={{
              background: 'rgba(229, 72, 77, 0.14)',
              borderColor: 'rgba(229, 72, 77, 0.3)',
            }}
            role="alert"
          >
            <div className={styles.localBannerText}>
              <AlertTriangle
                size={13}
                style={{ verticalAlign: 'text-bottom', marginRight: '6px' }}
              />
              {storageWarning}
            </div>
          </div>
        )}

        {/* Slim Local Override Bar */}
        {isUsingLocalData && (
          <div className={styles.localBanner} role="status">
            <div className={styles.localBannerText}>
              <strong>Đang dùng bản cục bộ</strong> (
              <code>{overriddenFiles.join(', ')}</code>)
            </div>
            <button
              type="button"
              id="btn-banner-sync-web"
              className="btn btn-sm btn-amber"
              onClick={() => void handleResetToWeb()}
            >
              <RefreshCw size={12} />
              Đồng bộ lại bản Web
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
          const showDot = item.key === 'news' && unredeemedCodesCount > 0;
          return (
            <button
              key={item.key}
              id={`nav-mobile-${item.key}`}
              type="button"
              aria-current={active ? 'page' : undefined}
              className={`${styles.bottomNavBtn} ${active ? styles.bottomNavActive : ''}`}
              onClick={() => onSelectTab(item.key)}
            >
              <div className={styles.bottomNavIconWrap}>
                <Icon size={17} />
                {showDot && <span className={styles.mobileDotBadge} />}
              </div>
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
