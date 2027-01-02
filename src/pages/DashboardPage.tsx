import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckSquare,
  Copy,
  Edit3,
  Flame,
  Gift,
  Heart,
  Plus,
  RotateCcw,
  Trash2,
  Video,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { analyzeCpBottlenecks } from '../utils/cpScoring';
import { copyToClipboard } from '../utils/clipboard';
import { CountdownTag } from '../components/CountdownTag';
import { Modal } from '../components/Modal';
import { SampleDataTag, VerifiedBadge } from '../components/StatusBadge';
import type { TabKey } from '../components/navItems';
import type { PriorityFocus, SpendingMode } from '../types/schemas';
import styles from './PageCommon.module.css';

type ChecklistWindow = 'daily' | 'next_7_days' | 'next_30_days';

const FOCUS_LABELS: Record<PriorityFocus, string> = {
  balanced: 'Cân bằng PvE & Boss',
  pve: 'PvE Đẩy Map',
  boss: 'Boss Syndicate',
  pvp: 'PvP Arena',
};

export function DashboardPage({
  onNavigate,
  onOpenVideoAudit,
  onOpenLeisureCenter,
}: {
  onNavigate: (tab: TabKey) => void;
  onOpenVideoAudit?: () => void;
  onOpenLeisureCenter?: () => void;
}) {
  const { data, catalog, updateFile, toggleRedeemedCode } = useHubData();
  const [checklistTab, setChecklistTab] = useState<ChecklistWindow>('daily');
  const [newTaskText, setNewTaskText] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const account = data?.account ?? null;
  const roster = data?.roster ?? null;
  const news = data?.news ?? null;

  const bottlenecks = useMemo(() => {
    if (!account || !roster) return [];
    return analyzeCpBottlenecks(account, roster, catalog).filter(
      (b) => !b.is_warning
    );
  }, [account, roster, catalog]);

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

  const rosterStats = useMemo(() => {
    if (!roster) return { activeCount: 0, armCount: 0, avgSubsystem: 0 };
    const active = roster.characters.filter(
      (c) => c.ownership_status === 'in_use'
    );
    const armCount = active.filter((c) => c.vibration_arm_owned).length;
    const avgSubsystem =
      roster.subsystems.length > 0
        ? Math.round(
            roster.subsystems.reduce((s, x) => s + x.completion_percent, 0) /
              roster.subsystems.length
          )
        : 0;
    return { activeCount: active.length, armCount, avgSubsystem };
  }, [roster]);

  if (!data || !account || !roster || !news) return null;

  const baseUrl = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const bannerUrl = `${baseUrl}images/command-banner.jpg`;

  const top3Bottlenecks = bottlenecks.slice(0, 3);
  const remainingMonthlyVnd = Math.max(
    0,
    account.budget_vnd_monthly - account.spent_vnd_current_month
  );
  const spentPercent =
    account.budget_vnd_monthly > 0
      ? Math.min(
          100,
          Math.round(
            (account.spent_vnd_current_month / account.budget_vnd_monthly) * 100
          )
        )
      : 0;

  const unredeemedCodes = giftCodes.filter(
    (c) => c.gift_code && !account.redeemed_codes.includes(c.gift_code)
  );

  const currentChecklist = account.action_checklists[checklistTab];
  const checklistDoneCount = currentChecklist.filter((x) => x.done).length;
  const checklistPct =
    currentChecklist.length > 0
      ? Math.round((checklistDoneCount / currentChecklist.length) * 100)
      : 0;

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
      window.setTimeout(() => setCopiedCode(null), 1600);
    }
  };

  return (
    <div className={styles.pageStack}>
      {/* Compact Awakener Profile Strip */}
      <section
        className={styles.topBanner}
        style={{ backgroundImage: `url(${bannerUrl})` }}
      >
        <div className={styles.topBannerInner}>
          <div>
            <div className={styles.tagRow} style={{ marginBottom: '4px' }}>
              <span className={`${styles.pill} ${styles.pillAmber}`}>
                {FOCUS_LABELS[account.priority_focus]}
              </span>
              <SampleDataTag
                isSample={account.data_origin === 'sample_placeholder'}
              />
            </div>
            <h1 className={styles.pageTitle}>
              Awakener Lv.{account.player_level ?? '?'} ·{' '}
              {account.story_progress.split('(')[0].trim()}
            </h1>
          </div>

          <div className={styles.tagRow}>
            <button
              type="button"
              id="btn-hero-open-video-audit"
              className="btn btn-primary"
              onClick={() => {
                if (onOpenVideoAudit) onOpenVideoAudit();
                else onNavigate('roster');
              }}
            >
              <Video size={14} />
              Quét Video Acc
            </button>
            <button
              type="button"
              id="btn-hero-open-leisure-center"
              className="btn"
              onClick={() => {
                if (onOpenLeisureCenter) onOpenLeisureCenter();
                else onNavigate('roster');
              }}
            >
              <Heart size={14} />
              Leisure Center
            </button>
            <button
              type="button"
              id="btn-toggle-edit-account"
              className="btn"
              onClick={() => setEditingProfile(true)}
            >
              <Edit3 size={14} />
              Sửa hồ sơ
            </button>
          </div>
        </div>
      </section>

      {/* 4 Crisp KPI Cards with Micro Progress Bars */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Lực chiến (CP)</span>
            <span className={`${styles.pill} mono-num`}>
              {rosterStats.avgSubsystem}% hệ CP
            </span>
          </div>
          <div className={styles.kpiValue}>
            {account.current_cp
              ? account.current_cp.toLocaleString('vi-VN')
              : 'Chưa nhập'}
          </div>
          <div className={styles.progressTrack}>
            <div
              className={styles.progressFill}
              style={{ width: `${rosterStats.avgSubsystem}%` }}
            />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Ngân sách còn lại</span>
            <span className={`${styles.pill} mono-num`}>
              {spentPercent}% đã dùng
            </span>
          </div>
          <div
            className={styles.kpiValue}
            style={{ color: 'var(--accent-emerald-bright)' }}
          >
            {remainingMonthlyVnd.toLocaleString('vi-VN')} ₫
          </div>
          <div className={styles.progressTrack}>
            <div
              className={styles.progressFill}
              style={{
                width: `${spentPercent}%`,
                background:
                  spentPercent >= 85
                    ? 'var(--accent-crimson)'
                    : 'var(--accent-emerald)',
              }}
            />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Đội hình ra trận</span>
            <span className={`${styles.pill} mono-num`}>
              {rosterStats.armCount}/{rosterStats.activeCount || 6} Trấn
            </span>
          </div>
          <div className={styles.kpiValue}>
            {rosterStats.activeCount}/6 Case
          </div>
          <div className={styles.progressTrack}>
            <div
              className={styles.progressFill}
              style={{
                width: `${Math.round((rosterStats.armCount / Math.max(1, rosterStats.activeCount)) * 100)}%`,
                background: 'var(--accent-amber)',
              }}
            />
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Code & Joint Bills</span>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ height: '22px', padding: '0 6px' }}
              onClick={() => onNavigate('news')}
            >
              Mở kho <ArrowUpRight size={12} />
            </button>
          </div>
          <div className={styles.kpiValue}>
            {unredeemedCodes.length} Code
          </div>
          <span className={styles.kpiSub}>
            Tồn {account.owned_joint_bills} JB · Quét 3 ngày/lần
          </span>
        </div>
      </div>

      {/* Main 2-Column Workspace: Top 3 CP Bottlenecks + Daily/Weekly Checklist */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Flame size={16} color="var(--accent-crimson)" />3 Ưu tiên Tăng CP Cao nhất
            </h2>
            <button
              type="button"
              id="btn-goto-roster-audit"
              className="btn btn-sm btn-ghost"
              onClick={() => onNavigate('roster')}
            >
              Chi tiết <ArrowUpRight size={13} />
            </button>
          </div>

          <div className={styles.dividedList}>
            {top3Bottlenecks.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Chưa có điểm nghẽn nghiêm trọng.
              </p>
            ) : (
              top3Bottlenecks.map((item, idx) => (
                <div key={item.id} className={styles.listRow}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className={styles.rowTop} style={{ marginBottom: '3px' }}>
                      <strong style={{ fontSize: '0.86rem' }}>
                        #{idx + 1}. {item.title}
                      </strong>
                      <span
                        className={`${styles.pill} ${idx === 0 ? styles.pillCrimson : styles.pillAmber} mono-num`}
                      >
                        {item.priority_score}đ
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: '0.79rem',
                        color: 'var(--text-secondary)',
                        marginBottom: '4px',
                      }}
                    >
                      {item.reason}
                    </p>
                    <div
                      style={{
                        fontSize: '0.77rem',
                        color: 'var(--accent-emerald-bright)',
                        fontWeight: 500,
                      }}
                    >
                      → {item.action_step}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <CheckSquare size={16} color="var(--accent-amber)" />
              Checklist Tiến độ ({checklistDoneCount}/{currentChecklist.length})
            </h2>
            {checklistTab === 'daily' && (
              <button
                type="button"
                id="btn-reset-daily-checklist"
                className="btn btn-sm btn-ghost"
                onClick={handleResetDaily}
              >
                <RotateCcw size={12} />
                Reset ngày
              </button>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              marginBottom: '10px',
              flexWrap: 'wrap',
            }}
          >
            <div className={styles.segmentedBar}>
              {(
                [
                  ['daily', 'Hằng ngày'],
                  ['next_7_days', '7 ngày'],
                  ['next_30_days', '30 ngày'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  id={`btn-checklist-tab-${key}`}
                  type="button"
                  className={`${styles.segmentBtn} ${checklistTab === key ? styles.segmentBtnActive : ''}`}
                  onClick={() => setChecklistTab(key)}
                >
                  {label}
                  <span className={styles.segmentCount}>
                    {
                      account.action_checklists[key].filter((x) => x.done)
                        .length
                    }
                    /{account.action_checklists[key].length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className={styles.progressTrack} style={{ marginBottom: '10px' }}>
            <div
              className={styles.progressFill}
              style={{
                width: `${checklistPct}%`,
                background: 'var(--accent-emerald)',
              }}
            />
          </div>

          <div className={styles.dividedList}>
            {currentChecklist.map((task) => (
              <div
                key={task.id}
                className={styles.listRow}
                style={{
                  alignItems: 'center',
                  opacity: task.done ? 0.55 : 1,
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '9px',
                    flex: 1,
                    minWidth: 0,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => handleToggleChecklist(task.id)}
                    style={{ marginTop: '3px', width: '15px', height: '15px' }}
                  />
                  <span
                    style={{
                      fontSize: '0.82rem',
                      textDecoration: task.done ? 'line-through' : 'none',
                    }}
                  >
                    {task.text}
                  </span>
                </label>

                <div className={styles.tagRow}>
                  {task.tag && <span className={styles.pill}>{task.tag}</span>}
                  {task.id.startsWith('custom-') && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      aria-label="Xóa mục tiêu"
                      onClick={() => handleDeleteChecklist(task.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <input
              id="input-new-checklist-task"
              type="text"
              className="input-field"
              placeholder="Thêm việc cần làm..."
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
              <Plus size={14} />
              Thêm
            </button>
          </div>
        </section>
      </div>

      {/* Bottom 2-Column Strip: Compact Gift Codes + Events */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Gift size={16} color="var(--accent-emerald-bright)" />
              Gift Code Chưa Nhập ({unredeemedCodes.length})
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => onNavigate('news')}
            >
              Tất cả ({giftCodes.length}) <ArrowUpRight size={13} />
            </button>
          </div>

          {unredeemedCodes.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Bạn đã nhập hết toàn bộ Gift Code Global hiện có!
            </p>
          ) : (
            <div className={styles.dividedList}>
              {unredeemedCodes.slice(0, 6).map((item) => {
                const code = item.gift_code || '';
                return (
                  <div
                    key={item.id}
                    className={styles.listRow}
                    style={{ alignItems: 'center' }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className={styles.tagRow}>
                        <span className={styles.ticketCode}>{code}</span>
                        <CountdownTag endsAt={item.ends_at} />
                      </div>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.rewards_summary || item.account_impact}
                      </div>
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
                            <Check size={12} color="var(--accent-emerald-bright)" />
                            Đã chép
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            Copy
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        id={`btn-redeem-toggle-${code}`}
                        className="btn btn-sm btn-amber"
                        onClick={() => toggleRedeemedCode(code)}
                      >
                        Đã nhập
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <CalendarClock size={16} color="var(--accent-sky)" />
              Sự kiện & Cập nhật Global
            </h2>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => onNavigate('news')}
            >
              Xem bản tin <ArrowUpRight size={13} />
            </button>
          </div>

          <div className={styles.dividedList}>
            {activeEvents.slice(0, 5).map((ev) => (
              <div key={ev.id} className={styles.listRow}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className={styles.rowTop} style={{ marginBottom: '3px' }}>
                    <span className={`${styles.pill} ${styles.pillSky}`}>
                      {ev.category}
                    </span>
                    <div className={styles.tagRow}>
                      <CountdownTag endsAt={ev.ends_at} />
                      <VerifiedBadge status={ev.verified_status} />
                    </div>
                  </div>
                  <strong style={{ fontSize: '0.84rem', display: 'block' }}>
                    {ev.title}
                  </strong>
                  <p
                    style={{
                      fontSize: '0.77rem',
                      color: 'var(--text-secondary)',
                      marginTop: '2px',
                    }}
                  >
                    {ev.account_impact}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Modal: Edit Account Profile */}
      <Modal
        open={editingProfile}
        title="Cập nhật Hồ sơ Awakener (Global)"
        onClose={() => setEditingProfile(false)}
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditingProfile(false)}
          >
            Xong
          </button>
        }
      >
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
      </Modal>
    </div>
  );
}
