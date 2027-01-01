import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckSquare,
  Copy,
  Edit3,
  Flame,
  Gift,
  Plus,
  RotateCcw,
  Trash2,
  Video,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { analyzeCpBottlenecks } from '../utils/cpScoring';
import { copyToClipboard } from '../utils/clipboard';
import { CountdownTag } from '../components/CountdownTag';
import { SampleDataTag, VerifiedBadge } from '../components/StatusBadge';
import type { TabKey } from '../components/navItems';
import type { PriorityFocus, SpendingMode } from '../types/schemas';
import styles from './PageCommon.module.css';

type ChecklistWindow = 'daily' | 'next_7_days' | 'next_30_days';

export function DashboardPage({
  onNavigate,
}: {
  onNavigate: (tab: TabKey) => void;
}) {
  const { data, updateFile, toggleRedeemedCode } = useHubData();
  const [checklistTab, setChecklistTab] = useState<ChecklistWindow>('daily');
  const [newTaskText, setNewTaskText] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const account = data?.account ?? null;
  const roster = data?.roster ?? null;
  const news = data?.news ?? null;

  const bottlenecks = useMemo(() => {
    if (!account || !roster) return [];
    return analyzeCpBottlenecks(account, roster).filter((b) => !b.is_warning);
  }, [account, roster]);

  const activeEvents = useMemo(() => {
    if (!news) return [];
    return news.items.filter(
      (n) =>
        n.category === 'Banner' ||
        n.category === 'Sự kiện' ||
        n.category === 'Bảo trì'
    );
  }, [news]);

  const giftCodes = useMemo(() => {
    if (!news) return [];
    return news.items.filter(
      (n) =>
        n.category === 'Gift Code' &&
        Boolean(n.gift_code) &&
        n.verified_status !== 'expired'
    );
  }, [news]);

  if (!data || !account || !roster || !news) return null;

  const baseUrl = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const bannerUrl = `${baseUrl}images/command-banner.jpg`;

  const top3Bottlenecks = bottlenecks.slice(0, 3);
  const remainingMonthlyVnd = Math.max(
    0,
    account.budget_vnd_monthly - account.spent_vnd_current_month
  );
  const unredeemedCount = giftCodes.filter(
    (c) => c.gift_code && !account.redeemed_codes.includes(c.gift_code)
  ).length;

  const handleToggleChecklist = (id: string) => {
    updateFile('account', (prev) => ({
      ...prev,
      action_checklists: {
        ...prev.action_checklists,
        [checklistTab]: prev.action_checklists[checklistTab].map((item) =>
          item.id === id ? { ...item, done: !item.done } : item
        ),
      },
    }));
  };

  const handleAddChecklist = () => {
    const text = newTaskText.trim();
    if (!text) return;
    updateFile('account', (prev) => ({
      ...prev,
      action_checklists: {
        ...prev.action_checklists,
        [checklistTab]: [
          ...prev.action_checklists[checklistTab],
          {
            id: `custom-${Date.now()}`,
            text,
            done: false,
            tag: 'Cá nhân',
          },
        ],
      },
    }));
    setNewTaskText('');
  };

  const handleDeleteChecklist = (id: string) => {
    updateFile('account', (prev) => ({
      ...prev,
      action_checklists: {
        ...prev.action_checklists,
        [checklistTab]: prev.action_checklists[checklistTab].filter(
          (item) => item.id !== id
        ),
      },
    }));
  };

  const handleResetDaily = () => {
    updateFile('account', (prev) => ({
      ...prev,
      action_checklists: {
        ...prev.action_checklists,
        daily: prev.action_checklists.daily.map((it) => ({
          ...it,
          done: false,
        })),
      },
    }));
  };

  const handleCopyCode = async (code: string) => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    }
  };

  return (
    <div className={styles.pageStack}>
      {/* Scarlet Covenant Tactical Command Hero Banner */}
      <section
        className={styles.heroBanner}
        style={{ backgroundImage: `url(${bannerUrl})` }}
      >
        <div className={styles.heroInner}>
          <div>
            <div className={styles.heroEyebrow}>
              ECHOCALYPSE: THE SCARLET COVENANT · GLOBAL ({account.platform_list.join(' / ')})
            </div>
            <h1 className={styles.heroTitle}>
              Trạm Chỉ Huy Awakener & Kiểm toán Lực chiến
            </h1>
            <p className={styles.heroSubtitle}>
              Theo dõi 3 nút thắt CP lớn nhất, kiểm toán toàn bộ tài khoản bằng video quay màn hình, kiểm soát ngân sách Joint Bills và săn Gift Code bản Global.
            </p>
            <div className={styles.tagRow} style={{ marginTop: '12px' }}>
              <SampleDataTag
                isSample={account.data_origin === 'sample_placeholder'}
              />
              <span className={`${styles.pill} mono-num`}>
                Cập nhật: {account.last_updated.slice(0, 10)}
              </span>
              <span className={`${styles.pill} ${styles.pillAmber} mono-num`}>
                Trọng tâm: {account.priority_focus.toUpperCase()}
              </span>
            </div>
          </div>

          <div className={styles.heroActions}>
            <button
              type="button"
              id="btn-hero-open-video-audit"
              className="btn btn-primary"
              onClick={() => onNavigate('roster')}
            >
              <Video size={15} />
              Quét Video Tài khoản
            </button>
            <button
              type="button"
              id="btn-toggle-edit-account"
              className="btn"
              onClick={() => setEditingProfile((v) => !v)}
            >
              <Edit3 size={14} />
              {editingProfile ? 'Đóng chỉnh sửa' : 'Sửa nhanh CP'}
            </button>
          </div>
        </div>
      </section>

      {/* Quick Inline Account Editor */}
      {editingProfile && (
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              Cập nhật nhanh Thông số Tài khoản Global
            </h2>
          </div>
          <div className={styles.formGrid}>
            <label className={styles.fieldLabel}>
              <span>Cấp độ Awakener</span>
              <input
                id="input-account-level"
                type="number"
                min={1}
                className="input-field mono-num"
                value={account.player_level ?? ''}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    data_origin: 'user_confirmed',
                    player_level: e.target.value
                      ? Math.max(1, Number(e.target.value))
                      : null,
                  }))
                }
              />
            </label>
            <label className={styles.fieldLabel}>
              <span>Lực chiến (CP) hiện tại</span>
              <input
                id="input-account-cp"
                type="number"
                min={0}
                className="input-field mono-num"
                value={account.current_cp ?? ''}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    data_origin: 'user_confirmed',
                    current_cp: e.target.value
                      ? Math.max(0, Number(e.target.value))
                      : null,
                  }))
                }
              />
            </label>
            <label className={styles.fieldLabel}>
              <span>Hạn mức tháng (VNĐ)</span>
              <input
                id="input-account-budget-month"
                type="number"
                step={50000}
                min={0}
                className="input-field mono-num"
                value={account.budget_vnd_monthly}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    budget_vnd_monthly: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
              />
            </label>
            <label className={styles.fieldLabel}>
              <span>Ngân sách mỗi đợt Banner (VNĐ)</span>
              <input
                id="input-account-budget-event"
                type="number"
                step={50000}
                min={0}
                className="input-field mono-num"
                value={account.budget_vnd_event}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    budget_vnd_event: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
              />
            </label>
            <label className={styles.fieldLabel}>
              <span>Joint Bills đang tồn</span>
              <input
                id="input-account-joint-bills"
                type="number"
                min={0}
                className="input-field mono-num"
                value={account.owned_joint_bills}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    owned_joint_bills: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
              />
            </label>
            <label className={styles.fieldLabel}>
              <span>Chế độ chi tiêu</span>
              <select
                id="select-account-spending-mode"
                className="select-field"
                value={account.spending_mode}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    spending_mode: e.target.value as SpendingMode,
                  }))
                }
              >
                <option value="f2p">F2P (0 ₫)</option>
                <option value="light_dolphin">Dolphin nhẹ (200k–500k/tháng)</option>
                <option value="banner_investor">Đầu tư theo Banner lớn</option>
              </select>
            </label>
            <label className={styles.fieldLabel}>
              <span>Trọng tâm ưu tiên</span>
              <select
                id="select-account-focus"
                className="select-field"
                value={account.priority_focus}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    priority_focus: e.target.value as PriorityFocus,
                  }))
                }
              >
                <option value="balanced">Cân bằng (PvE + Boss)</option>
                <option value="pve">Chuyên PvE Đẩy map / Abyss</option>
                <option value="boss">Chuyên Boss / Syndicate Raid</option>
                <option value="pvp">Chuyên PvP Arena / Cage Fight</option>
              </select>
            </label>
            <label className={styles.fieldLabel}>
              <span>Tiến độ cốt truyện / Map</span>
              <input
                id="input-account-story"
                type="text"
                className="input-field"
                value={account.story_progress}
                onChange={(e) =>
                  updateFile('account', (p) => ({
                    ...p,
                    data_origin: 'user_confirmed',
                    story_progress: e.target.value,
                  }))
                }
              />
            </label>
          </div>
        </section>
      )}

      {/* 4 Core KPI Cards */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Lực chiến Hiện tại (CP)</span>
          <div className={styles.kpiValue}>
            {account.current_cp
              ? account.current_cp.toLocaleString('vi-VN')
              : 'Chưa nhập'}
          </div>
          <span className={styles.kpiSub}>
            Lv.{account.player_level ?? '?'} · {account.story_progress.slice(0, 34)}
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Máy chủ & Nền tảng</span>
          <div className={styles.kpiValue} style={{ color: 'var(--accent-amber)' }}>
            {account.server_region}
          </div>
          <span className={styles.kpiSub}>
            {account.platform_list.join(' + ')} · Liên kết GTArcade
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Ngân sách Tháng Còn lại</span>
          <div
            className={styles.kpiValue}
            style={{ color: 'var(--accent-emerald)' }}
          >
            {remainingMonthlyVnd.toLocaleString('vi-VN')} ₫
          </div>
          <span className={styles.kpiSub}>
            Hạn mức {account.budget_vnd_monthly.toLocaleString('vi-VN')} ₫ · Đợt:{' '}
            {account.budget_vnd_event.toLocaleString('vi-VN')} ₫
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Joint Bills Tồn & Code Chưa Nhập</span>
          <div className={styles.kpiValue}>
            {account.owned_joint_bills} JB · {unredeemedCount} Code
          </div>
          <span className={styles.kpiSub}>
            Lịch quét: {account.schedule_config.frequency_label}
          </span>
        </div>
      </div>

      {/* Top 3 CP Bottlenecks + Action Roadmap Checklist */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Flame size={18} color="var(--accent-crimson)" />3 Nút thắt Lực chiến Lớn nhất
            </h2>
            <button
              type="button"
              id="btn-goto-roster-audit"
              className="btn btn-sm btn-ghost"
              onClick={() => onNavigate('roster')}
            >
              Xem toàn bộ CP Audit
            </button>
          </div>

          <div className={styles.itemList}>
            {top3Bottlenecks.length === 0 ? (
              <div className={styles.rowCard}>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Chưa phát hiện nút thắt CP nghiêm trọng. Hãy cập nhật danh sách Case và % tiến độ ở Tab 2 để đánh giá chi tiết hơn.
                </p>
              </div>
            ) : (
              top3Bottlenecks.map((item, idx) => (
                <div key={item.id} className={styles.rowCard}>
                  <div className={styles.rowTop}>
                    <strong>
                      #{idx + 1}. {item.title}
                    </strong>
                    <span
                      className={`${styles.pill} ${idx === 0 ? styles.pillCrimson : styles.pillAmber} mono-num`}
                    >
                      Điểm ưu tiên: {item.priority_score}/100
                    </span>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    {item.reason}
                  </p>
                  <div
                    style={{
                      fontSize: '0.82rem',
                      color: 'var(--accent-emerald)',
                      fontWeight: 500,
                    }}
                  >
                    Hành động: {item.action_step}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <CheckSquare size={18} color="var(--accent-amber)" />
              Lộ trình Hành động (Checklist)
            </h2>
            {checklistTab === 'daily' && (
              <button
                type="button"
                id="btn-reset-daily-checklist"
                className="btn btn-sm btn-ghost"
                onClick={handleResetDaily}
              >
                <RotateCcw size={13} />
                Làm mới ngày
              </button>
            )}
          </div>

          <div className={styles.tabPills} style={{ marginBottom: '12px' }}>
            {(
              [
                ['daily', 'Hằng ngày'],
                ['next_7_days', '7 ngày tới'],
                ['next_30_days', '30 ngày tới'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                id={`btn-checklist-tab-${key}`}
                type="button"
                className={`${styles.tabPillBtn} ${checklistTab === key ? styles.tabPillActive : ''}`}
                onClick={() => setChecklistTab(key)}
              >
                {label} (
                {account.action_checklists[key].filter((x) => x.done).length}/
                {account.action_checklists[key].length})
              </button>
            ))}
          </div>

          <div className={styles.itemList}>
            {account.action_checklists[checklistTab].map((task) => (
              <div
                key={task.id}
                className={styles.rowCard}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: '10px',
                  opacity: task.done ? 0.62 : 1,
                }}
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => handleToggleChecklist(task.id)}
                  aria-label={task.text}
                  style={{
                    marginTop: '4px',
                    width: '17px',
                    height: '17px',
                    cursor: 'pointer',
                  }}
                />
                <div
                  style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                  onClick={() => handleToggleChecklist(task.id)}
                >
                  <div
                    style={{
                      fontSize: '0.87rem',
                      textDecoration: task.done ? 'line-through' : 'none',
                    }}
                  >
                    {task.text}
                  </div>
                  {task.tag && (
                    <span
                      className={styles.pill}
                      style={{ marginTop: '4px' }}
                    >
                      {task.tag}
                    </span>
                  )}
                </div>
                {task.id.startsWith('custom-') && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    aria-label="Xóa mục tiêu"
                    onClick={() => handleDeleteChecklist(task.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              gap: '8px',
              marginTop: '12px',
            }}
          >
            <input
              id="input-new-checklist-task"
              type="text"
              className="input-field"
              placeholder="Thêm mục tiêu mới vào danh sách này..."
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddChecklist()}
            />
            <button
              type="button"
              id="btn-add-checklist-task"
              className="btn btn-primary"
              onClick={handleAddChecklist}
            >
              <Plus size={16} />
              Thêm
            </button>
          </div>
        </section>
      </div>

      {/* Active Events/Banners + Gift Codes Quick Vault */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <CalendarClock size={18} color="var(--accent-sky)" />
              Sự kiện, Banner & Bảo trì Global
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => onNavigate('news')}
            >
              Mở Bản tin
            </button>
          </div>

          <div className={styles.itemList}>
            {activeEvents.map((ev) => (
              <div key={ev.id} className={styles.rowCard}>
                <div className={styles.rowTop}>
                  <span className={`${styles.pill} ${styles.pillSky}`}>
                    {ev.category}
                  </span>
                  <div className={styles.tagRow}>
                    <CountdownTag endsAt={ev.ends_at} />
                    <VerifiedBadge status={ev.verified_status} />
                  </div>
                </div>
                <strong>{ev.title}</strong>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                  {ev.account_impact}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Gift size={18} color="var(--accent-emerald)" />
              Kho Gift Code Global Còn Hạn
            </h2>
            <span className={styles.pill}>
              Avatar → Basic Data → Redeem Code
            </span>
          </div>

          <div className={styles.itemList}>
            {giftCodes.map((item) => {
              const code = item.gift_code || '';
              const redeemed = account.redeemed_codes.includes(code);
              return (
                <div
                  key={item.id}
                  className={styles.rowCard}
                  style={{ opacity: redeemed ? 0.6 : 1 }}
                >
                  <div className={styles.rowTop}>
                    <div className={styles.tagRow}>
                      <code
                        className="mono-num"
                        style={{
                          fontSize: '0.96rem',
                          fontWeight: 700,
                          color: redeemed
                            ? 'var(--text-muted)'
                            : 'var(--accent-amber)',
                          background: 'var(--bg-input)',
                          padding: '3px 9px',
                          borderRadius: '6px',
                          border: '1px solid var(--border-strong)',
                        }}
                      >
                        {code}
                      </code>
                      <CountdownTag endsAt={item.ends_at} />
                    </div>

                    <div className={styles.tagRow}>
                      <button
                        type="button"
                        id={`btn-copy-code-${code}`}
                        className="btn btn-sm"
                        onClick={() => void handleCopyCode(code)}
                      >
                        {copiedCode === code ? (
                          <>
                            <Check size={14} color="var(--accent-emerald)" />
                            Đã copy
                          </>
                        ) : (
                          <>
                            <Copy size={14} />
                            Copy
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        id={`btn-redeem-toggle-${code}`}
                        className={`btn btn-sm ${redeemed ? 'btn-ghost' : 'btn-amber'}`}
                        onClick={() => toggleRedeemedCode(code)}
                      >
                        {redeemed ? 'Đã nhập ✓' : 'Tick Đã nhập'}
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {item.rewards_summary || item.account_impact}
                  </div>
                </div>
              );
            })}
          </div>

          {account.data_origin === 'sample_placeholder' && (
            <div className={styles.warningBox} style={{ marginTop: '12px' }}>
              <AlertTriangle
                size={15}
                style={{ verticalAlign: 'text-bottom', marginRight: '6px' }}
              />
              Thông số CP & dàn tướng đang hiển thị <strong>Dữ liệu mẫu</strong>. Mở Tab 2 để xem 5 màn hình cần chụp gửi Antigravity cập nhật dữ liệu thật!
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
