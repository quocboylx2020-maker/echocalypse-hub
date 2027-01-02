import { useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Gift,
  Globe,
  Lock,
  Newspaper,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { copyToClipboard } from '../utils/clipboard';
import { CountdownTag } from '../components/CountdownTag';
import { Modal } from '../components/Modal';
import { VerifiedBadge } from '../components/StatusBadge';
import type { NewsCategory, VerifiedStatus } from '../types/schemas';
import styles from './PageCommon.module.css';

const CATEGORIES: Array<'ALL' | NewsCategory> = [
  'ALL',
  'Gift Code',
  'Sự kiện',
  'Banner',
  'Bảo trì',
  'Cập nhật meta',
];

const CATEGORY_PILL_STYLE: Record<NewsCategory, string> = {
  Banner: 'pillCrimson',
  'Sự kiện': 'pillAmber',
  'Gift Code': 'pillEmerald',
  'Bảo trì': 'pillSky',
  'Cập nhật meta': 'pillSky',
  Khác: '',
};

export function NewsCodesPage() {
  const { data, toggleRedeemedCode, mergeNewsPaste } = useHubData();
  const [catFilter, setCatFilter] = useState<'ALL' | NewsCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VerifiedStatus>('ALL');
  const [hideRedeemed, setHideRedeemed] = useState(false);
  const [query, setQuery] = useState('');
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showSourceModal, setShowSourceModal] = useState(false);

  const account = data?.account ?? null;
  const news = data?.news ?? null;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: 0 };
    if (!news) return counts;
    counts.ALL = news.items.length;
    for (const item of news.items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [news]);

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

  const { codeTickets, articleItems } = useMemo(() => {
    const codes = filteredNews.filter((i) => Boolean(i.gift_code));
    const articles = filteredNews.filter((i) => !i.gift_code);
    return { codeTickets: codes, articleItems: articles };
  }, [filteredNews]);

  if (!data || !account || !news) return null;

  const unredeemedTotal = codeTickets.filter(
    (c) => c.gift_code && !account.redeemed_codes.includes(c.gift_code)
  ).length;

  const handleApplyNewsPaste = () => {
    if (!pasteText.trim()) return;
    const res = mergeNewsPaste(pasteText);
    if (res.ok) {
      setPasteFeedback(
        `Đã gộp thành công ${res.addedOrUpdated} mục bản tin / Gift Code!`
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
      {/* Compact Header */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Bản tin Global & Vé Gift Code</h1>
          <p className={styles.pageSubtitle}>
            Thông báo sự kiện, banner, bảo trì và mã quà tặng bản Global đã kiểm chứng nguồn (tách biệt SEA).
          </p>
        </div>

        <div className={styles.tagRow}>
          <button
            type="button"
            id="btn-toggle-source-matrix"
            className="btn btn-sm btn-ghost"
            onClick={() => setShowSourceModal(true)}
          >
            <Globe size={14} />
            Nguồn quét ({news.sources_matrix.length})
          </button>
          <button
            type="button"
            id="btn-open-quick-paste-news"
            className="btn btn-sm btn-primary"
            onClick={() => {
              setShowPasteModal(true);
              setPasteFeedback(null);
            }}
          >
            <ClipboardPaste size={14} />
            Dán nhanh JSON
          </button>
        </div>
      </div>

      {/* Category Segmented Bar + Compact Filter Strip */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className={styles.segmentedBar} role="tablist" aria-label="Loại bản tin">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              id={`btn-news-cat-${cat}`}
              type="button"
              role="tab"
              aria-selected={catFilter === cat}
              className={`${styles.segmentBtn} ${catFilter === cat ? styles.segmentBtnActive : ''}`}
              onClick={() => setCatFilter(cat)}
            >
              {cat === 'ALL' ? 'Tất cả' : cat}
              <span className={styles.segmentCount}>
                {categoryCounts[cat] ?? 0}
              </span>
            </button>
          ))}
        </div>

        <div className={styles.filterBar} style={{ marginBottom: 0 }}>
          <div style={{ position: 'relative' }}>
            <input
              id="input-news-search"
              type="text"
              className="input-field"
              style={{ paddingRight: '32px' }}
              placeholder="Tìm mã code, tướng, sự kiện..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Search
              size={14}
              style={{
                position: 'absolute',
                right: '11px',
                top: '10px',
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
            <option value="manual_check_needed">Kiểm tra tay</option>
            <option value="unverified">Chưa xác minh</option>
            <option value="expired">Hết hạn</option>
          </select>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '0 4px',
            }}
          >
            <input
              id="checkbox-hide-redeemed-codes"
              type="checkbox"
              checked={hideRedeemed}
              onChange={(e) => setHideRedeemed(e.target.checked)}
            />
            Ẩn code đã nhập
          </label>
        </div>
      </div>

      {filteredNews.length === 0 ? (
        <div className="surface-card" style={{ textAlign: 'center', padding: '28px' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>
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
        <>
          {/* Section 1: Compact Gift Code Ticket Grid (Paimon.moe / Prydwen style) */}
          {codeTickets.length > 0 && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className={styles.rowTop}>
                <h2 className={styles.sectionTitle}>
                  <Gift size={16} color="var(--accent-gold-bright)" />
                  Kho Gift Code Global
                  <span className={`${styles.pill} ${styles.pillAmber} mono-num`}>
                    {unredeemedTotal} chưa nhập / {codeTickets.length} mã
                  </span>
                </h2>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Nhập tại: Avatar → Basic Info → Redeem Code
                </span>
              </div>

              <div className={styles.ticketGrid}>
                {codeTickets.map((item) => {
                  const code = item.gift_code!;
                  const isRedeemed = account.redeemed_codes.includes(code);
                  return (
                    <div
                      key={item.id}
                      className={`${styles.ticketCard} ${isRedeemed ? styles.ticketRedeemed : ''}`}
                    >
                      <div>
                        <div className={styles.rowTop}>
                          <code className={styles.ticketCode}>{code}</code>
                          <VerifiedBadge status={item.verified_status} />
                        </div>
                        <div
                          style={{
                            fontSize: '0.76rem',
                            color: 'var(--text-secondary)',
                            marginTop: '3px',
                            lineHeight: 1.35,
                          }}
                        >
                          {item.rewards_summary || item.account_impact}
                        </div>
                      </div>

                      <div className={styles.rowTop} style={{ paddingTop: '4px' }}>
                        <a
                          href={item.source_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            fontSize: '0.71rem',
                            color: 'var(--text-muted)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          {item.platform_source} <ExternalLink size={10} />
                        </a>

                        <div className={styles.tagRow}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => void handleCopyCode(code)}
                          >
                            {copiedCode === code ? (
                              <>
                                <Check size={12} color="var(--accent-emerald)" /> Copy
                              </>
                            ) : (
                              <>
                                <Copy size={12} /> Copy
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${isRedeemed ? 'btn-ghost' : 'btn-amber'}`}
                            onClick={() => toggleRedeemedCode(code)}
                          >
                            {isRedeemed ? 'Đã nhập ✓' : 'Đánh dấu'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 2: Clean News, Banner & Patch Divided Timeline */}
          {articleItems.length > 0 && (
            <section className="surface-card">
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Newspaper size={16} color="var(--accent-crimson)" />
                  Dòng Thời gian Sự kiện, Banner & Meta ({articleItems.length})
                </h2>
              </div>

              <div className={styles.dividedList}>
                {articleItems.map((item) => {
                  const catCls = CATEGORY_PILL_STYLE[item.category];
                  return (
                    <article
                      key={item.id}
                      className={styles.listRow}
                      style={{ flexDirection: 'column', gap: '6px' }}
                    >
                      <div className={styles.rowTop} style={{ width: '100%' }}>
                        <div className={styles.tagRow}>
                          <span
                            className={`${styles.pill} ${catCls ? styles[catCls] : ''}`}
                          >
                            {item.category}
                          </span>
                          <span className={styles.pill}>{item.platform_source}</span>
                          {item.server_scope === 'SEA_Warning' && (
                            <span className={`${styles.pill} ${styles.pillAmber}`}>
                              <ShieldAlert size={11} /> Cảnh báo lệch SEA
                            </span>
                          )}
                        </div>

                        <div className={styles.tagRow}>
                          <CountdownTag endsAt={item.ends_at} />
                          <VerifiedBadge status={item.verified_status} />
                        </div>
                      </div>

                      <h3
                        style={{
                          fontSize: '0.93rem',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                        }}
                      >
                        {item.title}
                      </h3>

                      <p
                        style={{
                          fontSize: '0.81rem',
                          color: 'var(--text-secondary)',
                          lineHeight: 1.45,
                        }}
                      >
                        {item.account_impact}
                      </p>

                      <div
                        className={styles.rowTop}
                        style={{
                          width: '100%',
                          fontSize: '0.73rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span className="mono-num">
                          Đăng {item.published_at.slice(0, 10)} · Quét{' '}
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
                          Nguồn gốc <ExternalLink size={11} />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {/* Modal: Quick Paste News JSON */}
      <Modal
        open={showPasteModal}
        title="Dán nhanh JSON Bản tin / Gift Code"
        onClose={() => setShowPasteModal(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setShowPasteModal(false)}
            >
              Đóng
            </button>
            <button
              type="button"
              id="btn-apply-quick-news-json"
              className="btn btn-primary"
              onClick={handleApplyNewsPaste}
            >
              Gộp & Cập nhật
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className={styles.rowTop}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Dán mảng JSON <code>[...]</code> hoặc khối <code>```json</code> từ lệnh{' '}
              <code>news</code> / <code>code</code>.
            </span>
            <button
              type="button"
              className="btn btn-sm btn-amber"
              onClick={() => void handleReadClipboard()}
            >
              Dán từ Clipboard
            </button>
          </div>

          <textarea
            id="textarea-quick-news-json"
            className="textarea-field"
            placeholder='[{"id":"code-new","title":"Gift Code Mới","category":"Gift Code","gift_code":"EXAMPLE2027",...}]'
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />

          {pasteFeedback && (
            <div
              className={
                pasteFeedback.startsWith('Lỗi') ? styles.warningBox : styles.infoBox
              }
            >
              {pasteFeedback}
            </div>
          )}
        </div>
      </Modal>

      {/* Modal: Global Sources Matrix */}
      <Modal
        open={showSourceModal}
        title="Trạng thái Nguồn Tin Bản Global"
        wide
        onClose={() => setShowSourceModal(false)}
      >
        <div className={styles.dividedList}>
          {news.sources_matrix.map((src) => (
            <div
              key={src.source_name}
              className={styles.listRow}
              style={{ flexDirection: 'column', gap: '4px' }}
            >
              <div className={styles.rowTop} style={{ width: '100%' }}>
                <strong style={{ fontSize: '0.86rem' }}>{src.source_name}</strong>
                <span
                  className={`${styles.pill} ${
                    src.access_state === 'accessible'
                      ? styles.pillEmerald
                      : styles.pillAmber
                  }`}
                >
                  {src.access_state === 'accessible' ? (
                    'Tự động quét OK'
                  ) : (
                    <>
                      <Lock size={11} />{' '}
                      {src.access_state === 'login_walled'
                        ? 'Cần đăng nhập'
                        : 'Chặn Bot'}
                    </>
                  )}
                </span>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {src.note}
              </p>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
