import { useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { copyToClipboard } from '../utils/clipboard';
import { CountdownTag } from '../components/CountdownTag';
import { VerifiedBadge } from '../components/StatusBadge';
import type { NewsCategory, VerifiedStatus } from '../types/schemas';
import styles from './PageCommon.module.css';

const CATEGORIES: Array<'ALL' | NewsCategory> = [
  'ALL',
  'Banner',
  'Sự kiện',
  'Gift Code',
  'Bảo trì',
  'Cập nhật meta',
  'Khác',
];

export function NewsCodesPage() {
  const { data, toggleRedeemedCode, mergeNewsPaste } = useHubData();
  const [catFilter, setCatFilter] = useState<'ALL' | NewsCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VerifiedStatus>('ALL');
  const [hideRedeemed, setHideRedeemed] = useState(false);
  const [query, setQuery] = useState('');
  const [showPasteDrawer, setShowPasteDrawer] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showSourceMatrix, setShowSourceMatrix] = useState(false);

  const account = data?.account ?? null;
  const news = data?.news ?? null;

  const filteredNews = useMemo(() => {
    if (!news || !account) return [];
    return news.items.filter((item) => {
      if (catFilter !== 'ALL' && item.category !== catFilter) return false;
      if (statusFilter !== 'ALL' && item.verified_status !== statusFilter)
        return false;
      if (
        hideRedeemed &&
        item.gift_code &&
        account.redeemed_codes.includes(item.gift_code)
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = `${item.title} ${item.account_impact} ${item.gift_code || ''} ${item.platform_source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [news, account, catFilter, statusFilter, hideRedeemed, query]);

  if (!data || !account || !news) return null;

  const handleApplyNewsPaste = () => {
    if (!pasteText.trim()) return;
    const res = mergeNewsPaste(pasteText);
    if (res.ok) {
      setPasteFeedback(
        `Đã cập nhật thành công ${res.addedOrUpdated} mục tin tức / Gift Code vào bản cục bộ!`
      );
      setPasteText('');
    } else {
      setPasteFeedback(`Lỗi: ${res.errors.join(' ')}`);
    }
  };

  const handleReadClipboard = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) setPasteText(txt);
    } catch {
      setPasteFeedback(
        'Trình duyệt yêu cầu dán thủ công vào ô bên dưới (Nhấn giữ -> Dán).'
      );
    }
  };

  const handleCopyCode = async (code: string) => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    }
  };

  const handleResetFilters = () => {
    setCatFilter('ALL');
    setStatusFilter('ALL');
    setHideRedeemed(false);
    setQuery('');
  };

  return (
    <div className={styles.pageStack}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            Bản tin Đa nền tảng & Gift Code (Global)
          </h1>
          <p className={styles.pageSubtitle}>
            Cập nhật thông báo bảo trì, sự kiện, banner và Gift Code server Global kèm nguồn xác minh và cảnh báo chống trộn server SEA.
          </p>
        </div>

        <div className={styles.tagRow}>
          <button
            type="button"
            id="btn-toggle-source-matrix"
            className="btn btn-sm btn-ghost"
            onClick={() => setShowSourceMatrix((v) => !v)}
          >
            <Globe size={14} />
            {showSourceMatrix ? 'Ẩn Ma trận Nguồn' : 'Trạng thái Nguồn quét'}
          </button>
          <button
            type="button"
            id="btn-open-quick-paste-news"
            className="btn btn-primary"
            onClick={() => {
              setShowPasteDrawer((v) => !v);
              setPasteFeedback(null);
            }}
          >
            <ClipboardPaste size={16} />
            Dán nhanh JSON bản tin
          </button>
        </div>
      </div>

      {/* Quick Mobile JSON Paste Panel */}
      {showPasteDrawer && (
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              Dán nhanh JSON Bản tin / Gift Code từ Antigravity
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-amber"
              onClick={() => void handleReadClipboard()}
            >
              Lấy từ Clipboard
            </button>
          </div>
          <p
            style={{
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              marginBottom: '10px',
            }}
          >
            Hỗ trợ dán trực tiếp cả khối mã Markdown (<code>```json ... ```</code>), file{' '}
            <code>news.json</code> đầy đủ, đối tượng <code>{`{ "items": [...] }`}</code> hoặc mảng{' '}
            <code>[...]</code> từ lệnh <code>news</code> / <code>code</code> trên điện thoại. Các mục mới sẽ được gộp tự động mà không mất trạng thái code đã nhập.
          </p>
          <textarea
            id="textarea-quick-news-json"
            className="textarea-field"
            placeholder='[{"id":"code-new","title":"Gift Code Mới","category":"Gift Code","gift_code":"EXAMPLE2027",...}]'
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          {pasteFeedback && (
            <div
              style={{
                marginTop: '8px',
                fontSize: '0.83rem',
                color: pasteFeedback.startsWith('Lỗi')
                  ? '#ff8f90'
                  : 'var(--accent-emerald)',
              }}
            >
              {pasteFeedback}
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '8px',
              marginTop: '10px',
            }}
          >
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setShowPasteDrawer(false)}
            >
              Đóng
            </button>
            <button
              type="button"
              id="btn-apply-quick-news-json"
              className="btn btn-primary"
              onClick={handleApplyNewsPaste}
            >
              Gộp & Cập nhật Bản tin
            </button>
          </div>
        </section>
      )}

      {/* Transparency Source Matrix */}
      {showSourceMatrix && (
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              Ma trận Nguồn Tin Bản Global (Tự động vs Cần bổ sung thủ công)
            </h2>
          </div>
          <div className={styles.twoCol}>
            {news.sources_matrix.map((src) => (
              <div key={src.source_name} className={styles.rowCard}>
                <div className={styles.rowTop}>
                  <strong>{src.source_name}</strong>
                  <span
                    className={`${styles.pill} ${
                      src.access_state === 'accessible'
                        ? styles.pillEmerald
                        : styles.pillAmber
                    }`}
                  >
                    {src.access_state === 'accessible' ? (
                      'Quét tự động OK'
                    ) : (
                      <>
                        <Lock size={11} />{' '}
                        {src.access_state === 'login_walled'
                          ? 'Chặn đăng nhập'
                          : 'Chặn Bot / Cloudflare'}
                      </>
                    )}
                  </span>
                </div>
                <p style={{ fontSize: '0.81rem', color: 'var(--text-secondary)' }}>
                  {src.note}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters & Search */}
      <section className="surface-card">
        <div className={styles.tabPills} style={{ marginBottom: '12px' }}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              id={`btn-news-cat-${cat}`}
              type="button"
              className={`${styles.tabPillBtn} ${catFilter === cat ? styles.tabPillActive : ''}`}
              onClick={() => setCatFilter(cat)}
            >
              {cat === 'ALL' ? 'Tất cả loại tin' : cat}
            </button>
          ))}
        </div>

        <div className={styles.filterBar} style={{ marginBottom: 0 }}>
          <div style={{ position: 'relative' }}>
            <input
              id="input-news-search"
              type="text"
              className="input-field"
              style={{ paddingRight: '34px' }}
              placeholder="Tìm tiêu đề, tên tướng, mã code, nguồn..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Search
              size={15}
              style={{
                position: 'absolute',
                right: '12px',
                top: '12px',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
          </div>

          <select
            id="select-news-verified-filter"
            className="select-field"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | VerifiedStatus)
            }
          >
            <option value="ALL">Mọi trạng thái xác minh</option>
            <option value="verified">Đã xác minh Global</option>
            <option value="manual_check_needed">Cần kiểm tra thủ công</option>
            <option value="unverified">Chưa xác minh</option>
            <option value="expired">Hết hạn</option>
          </select>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.83rem',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '0 6px',
            }}
          >
            <input
              id="checkbox-hide-redeemed-codes"
              type="checkbox"
              checked={hideRedeemed}
              onChange={(e) => setHideRedeemed(e.target.checked)}
            />
            Ẩn Gift Code đã nhập
          </label>
        </div>
      </section>

      {/* News & Codes Feed */}
      <div className={styles.itemList}>
        {filteredNews.length === 0 ? (
          <div className="surface-card" style={{ textAlign: 'center', padding: '28px' }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
              Không có bản tin hoặc Gift Code nào khớp với bộ lọc hiện tại.
            </p>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={handleResetFilters}
            >
              <RotateCcw size={13} />
              Đặt lại bộ lọc
            </button>
          </div>
        ) : (
          filteredNews.map((item) => {
            const isCode = Boolean(item.gift_code);
            const isRedeemed =
              item.gift_code && account.redeemed_codes.includes(item.gift_code);

            return (
              <article
                key={item.id}
                className="surface-card"
                style={{
                  opacity: isRedeemed ? 0.65 : 1,
                  borderColor:
                    item.server_scope === 'SEA_Warning'
                      ? 'rgba(226, 164, 59, 0.38)'
                      : undefined,
                }}
              >
                <div className={styles.rowTop} style={{ marginBottom: '8px' }}>
                  <div className={styles.tagRow}>
                    <span className={`${styles.pill} ${styles.pillSky}`}>
                      {item.category}
                    </span>
                    <span className={styles.pill}>{item.platform_source}</span>
                    {item.server_scope === 'SEA_Warning' && (
                      <span className={`${styles.pill} ${styles.pillAmber}`}>
                        <ShieldAlert size={12} /> Cảnh báo có thể lệch lịch SEA
                      </span>
                    )}
                  </div>

                  <div className={styles.tagRow}>
                    <CountdownTag endsAt={item.ends_at} />
                    <VerifiedBadge status={item.verified_status} />
                  </div>
                </div>

                <h3 style={{ fontSize: '1.02rem', marginBottom: '6px' }}>
                  {item.title}
                </h3>

                {isCode && item.gift_code && (
                  <div
                    className={styles.rowTop}
                    style={{
                      background: 'var(--bg-surface-subtle)',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-strong)',
                      marginBottom: '8px',
                    }}
                  >
                    <div>
                      <code
                        className="mono-num"
                        style={{
                          fontSize: '1.04rem',
                          fontWeight: 700,
                          color: 'var(--accent-amber)',
                        }}
                      >
                        {item.gift_code}
                      </code>
                      {item.rewards_summary && (
                        <div
                          style={{
                            fontSize: '0.8rem',
                            color: 'var(--text-secondary)',
                            marginTop: '2px',
                          }}
                        >
                          Quà: {item.rewards_summary}
                        </div>
                      )}
                    </div>

                    <div className={styles.tagRow}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void handleCopyCode(item.gift_code!)}
                      >
                        {copiedCode === item.gift_code ? (
                          <>
                            <Check size={14} color="var(--accent-emerald)" /> Đã copy
                          </>
                        ) : (
                          <>
                            <Copy size={14} /> Copy mã
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${isRedeemed ? 'btn-ghost' : 'btn-amber'}`}
                        onClick={() => toggleRedeemedCode(item.gift_code!)}
                      >
                        {isRedeemed ? 'Đã nhập ✓' : 'Tick Đã nhập'}
                      </button>
                    </div>
                  </div>
                )}

                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  <strong>Tác động tới tài khoản:</strong> {item.account_impact}
                </p>

                <div
                  className={styles.rowTop}
                  style={{
                    marginTop: '10px',
                    fontSize: '0.76rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span className="mono-num">
                    Đăng: {item.published_at.slice(0, 10)} · Quét lúc:{' '}
                    {item.checked_at.slice(0, 16).replace('T', ' ')} UTC
                  </span>
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    Mở nguồn gốc <ExternalLink size={12} />
                  </a>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
