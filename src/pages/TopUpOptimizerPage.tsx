import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle,
  ExternalLink,
  PlusCircle,
  RotateCcw,
  ShieldOff,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { analyzeCpBottlenecks } from '../utils/cpScoring';
import {
  optimizeTopUpPlan,
  type SpendGoal,
  type SpendTimeframe,
} from '../utils/topupCalculator';
import { VerifiedBadge } from '../components/StatusBadge';
import type { RoiTier } from '../types/schemas';
import styles from './PageCommon.module.css';

const ROI_LABELS: Record<RoiTier, { text: string; cls: string }> = {
  must_buy: { text: 'Nên mua (#1 ROI)', cls: 'pillEmerald' },
  good_value: { text: 'Đáng tiền', cls: 'pillSky' },
  situational: { text: 'Tùy tình huống', cls: 'pillAmber' },
  trap_skip: { text: 'Kém hiệu quả / Bỏ qua', cls: 'pillCrimson' },
};

export function TopUpOptimizerPage() {
  const { data, updateFile } = useHubData();
  const [budgetInput, setBudgetInput] = useState<number>(
    () => data?.account.budget_vnd_event ?? 250000
  );
  const [timeframe, setTimeframe] = useState<SpendTimeframe>('month');
  const [goal, setGoal] = useState<SpendGoal>('long_term');
  const [includeUnverifiedInGame, setIncludeUnverifiedInGame] =
    useState<boolean>(true);

  const [spendName, setSpendName] = useState('');
  const [spendChannel, setSpendChannel] = useState('GTarcade Web Joint Bills');
  const [spendAmount, setSpendAmount] = useState<number>(127245);

  const account = data?.account ?? null;
  const roster = data?.roster ?? null;
  const packs = data?.packs ?? null;
  const news = data?.news ?? null;

  const bottlenecks = useMemo(() => {
    if (!account || !roster) return [];
    return analyzeCpBottlenecks(account, roster);
  }, [account, roster]);

  const unredeemedCodesCount = useMemo(() => {
    if (!account || !news) return 0;
    return news.items.filter(
      (n) =>
        n.category === 'Gift Code' &&
        n.gift_code &&
        n.server_scope === 'Global' &&
        n.verified_status !== 'expired' &&
        !account.redeemed_codes.includes(n.gift_code)
    ).length;
  }, [account, news]);

  const plan = useMemo(() => {
    if (!account || !packs) return null;
    return optimizeTopUpPlan(
      budgetInput,
      timeframe,
      goal,
      account,
      packs,
      bottlenecks,
      {
        includeUnverifiedInGame,
        unredeemedCodesCount,
      }
    );
  }, [
    budgetInput,
    timeframe,
    goal,
    account,
    packs,
    bottlenecks,
    includeUnverifiedInGame,
    unredeemedCodesCount,
  ]);

  if (!data || !account || !roster || !packs || !plan) return null;

  const addSpendingRecord = (
    label: string,
    amt: number,
    channel: string
  ) => {
    if (amt <= 0) return;
    const record = {
      id: `tx-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      pack_name: label,
      channel,
      amount_vnd: amt,
    };
    updateFile('packs', (prev) => ({
      ...prev,
      spending_history: [record, ...prev.spending_history],
    }));
    updateFile('account', (prev) => ({
      ...prev,
      spent_vnd_current_month: prev.spent_vnd_current_month + amt,
    }));
  };

  const handleLogPurchase = () => {
    const label = spendName.trim() || 'Gói nạp Global';
    const amt = Math.max(0, Number(spendAmount) || 0);
    if (amt <= 0) return;
    addSpendingRecord(label, amt, spendChannel);
    setSpendName('');
  };

  const handleDeletePurchase = (id: string, amt: number) => {
    updateFile('packs', (prev) => ({
      ...prev,
      spending_history: prev.spending_history.filter((x) => x.id !== id),
    }));
    updateFile('account', (prev) => ({
      ...prev,
      spent_vnd_current_month: Math.max(0, prev.spent_vnd_current_month - amt),
    }));
  };

  const handleResetMonthlySpend = () => {
    const ok = window.confirm(
      'Đặt lại tổng chi tiêu tháng hiện tại về 0 ₫ (bắt đầu chu kỳ tháng mới)? Lịch sử giao dịch cũ bên dưới vẫn được giữ để tra cứu.'
    );
    if (!ok) return;
    updateFile('account', (prev) => ({
      ...prev,
      spent_vnd_current_month: 0,
    }));
  };

  const monthRatio =
    account.budget_vnd_monthly > 0
      ? Math.min(
          100,
          Math.round(
            (account.spent_vnd_current_month / account.budget_vnd_monthly) * 100
          )
        )
      : 0;

  return (
    <div className={styles.pageStack}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            Máy tính Gói nạp & Tối ưu Ngân sách (Global)
          </h1>
          <p className={styles.pageSubtitle}>
            So sánh Mobile Android, Steam Wallet và GTarcade Web (+10% Joint Bills); gợi ý giỏ mua đúng mảnh ghép đội hình còn thiếu và kiểm soát FOMO.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Calculator size={18} color="var(--accent-amber)" />
            Bộ lọc Ngân sách & Mục tiêu Nạp
          </h2>
          <div className={styles.tabPills}>
            {[0, 130000, 250000, 500000, 1000000].map((preset) => (
              <button
                key={preset}
                type="button"
                className={`${styles.tabPillBtn} ${budgetInput === preset ? styles.tabPillActive : ''}`}
                onClick={() => setBudgetInput(preset)}
              >
                {preset === 0
                  ? '0 ₫ (F2P)'
                  : `${(preset / 1000).toLocaleString('vi-VN')}k`}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.formGrid}>
          <label className={styles.fieldLabel}>
            <span>Ngân sách dự kiến đợt này (VNĐ)</span>
            <input
              id="input-topup-budget"
              type="number"
              step={25000}
              min={0}
              className="input-field mono-num"
              value={budgetInput}
              onChange={(e) =>
                setBudgetInput(Math.max(0, Number(e.target.value) || 0))
              }
            />
          </label>

          <label className={styles.fieldLabel}>
            <span>Khung thời gian</span>
            <select
              id="select-topup-timeframe"
              className="select-field"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as SpendTimeframe)}
            >
              <option value="month">Theo Tháng (Ưu tiên Thẻ tháng & bền vững)</option>
              <option value="banner">Theo Đợt Banner UR/MR (BOGO / Raven Pact)</option>
              <option value="week">Ngắn hạn trong Tuần</option>
            </select>
          </label>

          <label className={styles.fieldLabel}>
            <span>Mục tiêu tài nguyên</span>
            <select
              id="select-topup-goal"
              className="select-field"
              value={goal}
              onChange={(e) => setGoal(e.target.value as SpendGoal)}
            >
              <option value="long_term">Tích Iridimorphite dài hạn (ROI cao nhất)</option>
              <option value="pulls">Đủ lượt quay Banner / Trấn</option>
              <option value="gear_cp">Đẩy Vibration Arm / Chimera / Artifact</option>
              <option value="star_up">Nâng sao đột phá UR/MR chủ lực</option>
            </select>
          </label>

          <label className={styles.fieldLabel}>
            <span>Tỷ giá quy đổi 1 USD (VNĐ)</span>
            <input
              id="input-fx-rate"
              type="number"
              step={100}
              min={20000}
              className="input-field mono-num"
              value={account.exchange_rate_usd_vnd}
              onChange={(e) =>
                updateFile('account', (prev) => ({
                  ...prev,
                  exchange_rate_usd_vnd: Math.max(
                    20000,
                    Number(e.target.value) || 25500
                  ),
                }))
              }
            />
          </label>
        </div>

        <div
          style={{
            marginTop: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <input
              id="checkbox-include-unverified-packs"
              type="checkbox"
              checked={includeUnverifiedInGame}
              onChange={(e) => setIncludeUnverifiedInGame(e.target.checked)}
            />
            Bao gồm gói In-Game ước tính (Monthly Card / Raven Pact / BOGO — cần ảnh xác minh)
          </label>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Joint Bills hiện có: <strong className="mono-num">{account.owned_joint_bills} JB</strong>
          </span>
        </div>

        <p style={{ marginTop: '8px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {packs.fx_reference_note}
        </p>
      </section>

      {/* Side-by-Side: Optimal Buy Basket vs Hold/Wait Scenario */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Sparkles size={18} color="var(--accent-emerald)" />
              Kịch bản A: Giỏ Gói Mua Tối Ưu Trong Hạn Mức
            </h2>
          </div>

          <div
            className={styles.rowCard}
            style={{
              borderColor:
                plan.verdict === 'hold_budget'
                  ? 'rgba(226, 164, 59, 0.4)'
                  : 'rgba(46, 184, 122, 0.4)',
              marginBottom: '12px',
            }}
          >
            <strong>{plan.verdict_headline}</strong>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {plan.verdict_explanation}
            </p>
            <div
              style={{
                fontSize: '0.82rem',
                color: 'var(--accent-amber)',
                fontWeight: 500,
              }}
            >
              Quy trình thanh toán chuẩn: {plan.joint_bills_execution_plan}
            </div>
          </div>

          {plan.has_unverified_in_basket && (
            <div className={styles.warningBox} style={{ marginBottom: '12px' }}>
              <AlertTriangle
                size={14}
                style={{ verticalAlign: 'text-bottom', marginRight: '6px' }}
              />
              Giỏ đề xuất đang chứa gói In-Game gắn nhãn <strong>Chưa xác minh</strong>. Hãy chụp màn hình cửa hàng trong game gửi lệnh <code>parse-img</code> trước khi bấm mua để xác nhận đúng vật phẩm & giá!
            </div>
          )}

          <div className={styles.itemList}>
            {plan.free_claims.map((fp) => (
              <div key={fp.id} className={styles.rowCard}>
                <div className={styles.rowTop}>
                  <strong>[0 ₫ Bắt buộc lấy] {fp.name}</strong>
                  <span className={`${styles.pill} ${styles.pillEmerald}`}>
                    MIỄN PHÍ
                  </span>
                </div>
                <div style={{ fontSize: '0.81rem', color: 'var(--text-secondary)' }}>
                  {fp.items_received.join(' · ')}
                </div>
              </div>
            ))}

            {plan.recommended_paid_basket.map((item) => (
              <div key={item.id} className={styles.rowCard}>
                <div className={styles.rowTop}>
                  <strong>{item.name}</strong>
                  <div className={styles.tagRow}>
                    <span className={`${styles.pill} ${styles.pillAmber} mono-num`}>
                      ~{item.dynamic_vnd.toLocaleString('vi-VN')} ₫ ($
                      {item.price_original})
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title="Ghi nhanh gói này vào sổ chi tiêu tháng"
                      onClick={() =>
                        addSpendingRecord(
                          item.name,
                          item.dynamic_vnd,
                          item.channel === 'ch-gtarcade-web-shop'
                            ? 'GTarcade Web Shop'
                            : 'GTarcade Web Joint Bills'
                        )
                      }
                    >
                      <PlusCircle size={13} />
                      Ghi chi
                    </button>
                  </div>
                </div>
                <div className={styles.tagRow}>
                  <VerifiedBadge status={item.verified_status} />
                  {item.joint_bills_cost ? (
                    <span className={`${styles.pill} mono-num`}>
                      Trừ {item.joint_bills_cost} Joint Bills
                    </span>
                  ) : null}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {item.advisor_note}
                </div>
                {item.matched_bottlenecks.length > 0 && (
                  <div style={{ fontSize: '0.8rem', color: 'var(--accent-emerald)' }}>
                    <CheckCircle
                      size={13}
                      style={{ verticalAlign: 'text-bottom', marginRight: '5px' }}
                    />
                    Gỡ trực tiếp nút thắt: {item.matched_bottlenecks.join('; ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <ShieldOff size={18} color="var(--accent-sky)" />
              Kịch bản B: {plan.hold_scenario_comparison.title}
            </h2>
          </div>

          <div className={styles.itemList}>
            {plan.hold_scenario_comparison.benefits.map((b, i) => (
              <div key={i} className={styles.rowCard}>
                <p style={{ fontSize: '0.85rem' }}>{b}</p>
              </div>
            ))}
            <div className={styles.warningBox}>
              <strong>Khi nào nên chọn Giữ Ngân Sách?</strong>{' '}
              {plan.hold_scenario_comparison.when_to_choose_hold}
            </div>
          </div>

          {/* Monthly Spending Discipline Tracker */}
          <div style={{ marginTop: '20px' }}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>
                <Wallet size={17} color="var(--accent-amber)" />
                Kiểm soát Chi tiêu Tháng ({monthRatio}%)
              </h3>
              <div className={styles.tagRow}>
                <span className="mono-num" style={{ fontSize: '0.83rem' }}>
                  {account.spent_vnd_current_month.toLocaleString('vi-VN')} /{' '}
                  {account.budget_vnd_monthly.toLocaleString('vi-VN')} ₫
                </span>
                {account.spent_vnd_current_month > 0 && (
                  <button
                    type="button"
                    id="btn-reset-monthly-spend"
                    className="btn btn-sm btn-ghost"
                    onClick={handleResetMonthlySpend}
                  >
                    <RotateCcw size={12} />
                    Tháng mới
                  </button>
                )}
              </div>
            </div>

            <div className={styles.progressTrack} style={{ marginBottom: '12px' }}>
              <div
                className={styles.progressFill}
                style={{
                  width: `${monthRatio}%`,
                  background:
                    monthRatio >= 90
                      ? 'var(--accent-crimson)'
                      : 'var(--accent-emerald)',
                }}
              />
            </div>

            <div className={styles.formGrid} style={{ marginBottom: '10px' }}>
              <input
                type="text"
                className="input-field"
                placeholder="Tên gói vừa nạp..."
                value={spendName}
                onChange={(e) => setSpendName(e.target.value)}
              />
              <input
                type="number"
                className="input-field mono-num"
                placeholder="Số tiền VNĐ"
                value={spendAmount}
                onChange={(e) => setSpendAmount(Number(e.target.value) || 0)}
              />
              <select
                className="select-field"
                value={spendChannel}
                onChange={(e) => setSpendChannel(e.target.value)}
              >
                <option value="GTarcade Web Joint Bills">GTarcade Web (+10% JB)</option>
                <option value="Steam Wallet">Steam Wallet</option>
                <option value="Google Play Android">Google Play Android</option>
              </select>
            </div>
            <button
              type="button"
              id="btn-log-spending"
              className="btn btn-sm btn-primary"
              onClick={handleLogPurchase}
            >
              <PlusCircle size={14} />
              Ghi nhận giao dịch vào tháng này
            </button>

            {packs.spending_history.length > 0 && (
              <div className={styles.itemList} style={{ marginTop: '12px' }}>
                {packs.spending_history.map((tx) => (
                  <div key={tx.id} className={styles.rowCard}>
                    <div className={styles.rowTop}>
                      <span>
                        <strong>{tx.pack_name}</strong> ({tx.channel} · {tx.date})
                      </span>
                      <div className={styles.tagRow}>
                        <strong className="mono-num">
                          {tx.amount_vnd.toLocaleString('vi-VN')} ₫
                        </strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          aria-label={`Xóa giao dịch ${tx.pack_name}`}
                          onClick={() =>
                            handleDeletePurchase(tx.id, tx.amount_vnd)
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 4 Channels Comparison */}
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            Bảng So sánh Kênh Nạp Bản Global (Web Official vs Steam vs Android)
          </h2>
        </div>

        <div className={styles.twoCol}>
          {packs.channels.map((ch) => (
            <div key={ch.id} className={styles.rowCard}>
              <div className={styles.rowTop}>
                <strong>{ch.name}</strong>
                <div className={styles.tagRow}>
                  {ch.bonus_percent > 0 && (
                    <span className={`${styles.pill} ${styles.pillEmerald} mono-num`}>
                      +{ch.bonus_percent}% Bonus
                    </span>
                  )}
                  <VerifiedBadge status={ch.verified_status} />
                </div>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--accent-amber)' }}>
                {ch.cumulative_rule_note}
              </div>
              <div style={{ fontSize: '0.81rem', color: 'var(--text-secondary)' }}>
                Lưu ý phí / tỷ giá: {ch.fee_fx_warning}
              </div>
              <div className={styles.rowTop}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Ưu điểm: {ch.pros}
                </span>
                <a
                  href={ch.source_url}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    fontSize: '0.78rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  Nguồn <ExternalLink size={12} />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Complete Ranked Pack Catalog (including Trap Warning Badges) */}
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            Bảng Xếp hạng Toàn bộ Gói nạp & Nhãn Cảnh báo ROI
          </h2>
        </div>

        <div className={styles.itemList}>
          {plan.all_ranked_packs.map((p) => {
            const tierMeta = ROI_LABELS[p.roi_tier];
            return (
              <div
                key={p.id}
                className={styles.rowCard}
                style={
                  p.roi_tier === 'trap_skip'
                    ? {
                        borderColor: 'rgba(217, 56, 58, 0.38)',
                        background: 'rgba(217, 56, 58, 0.06)',
                      }
                    : undefined
                }
              >
                <div className={styles.rowTop}>
                  <div className={styles.tagRow}>
                    <strong>{p.name}</strong>
                    <span className={styles.pill}>{p.category}</span>
                    <span className={`${styles.pill} ${styles[tierMeta.cls]}`}>
                      {p.roi_tier === 'trap_skip' && (
                        <AlertTriangle size={12} />
                      )}
                      {tierMeta.text}
                    </span>
                    <VerifiedBadge status={p.verified_status} />
                  </div>

                  <strong className="mono-num" style={{ color: 'var(--accent-amber)' }}>
                    {p.dynamic_vnd === 0
                      ? p.currency === 'GT_POINTS'
                        ? '0 ₫ (Đổi GT Points)'
                        : '0 ₫ (Miễn phí)'
                      : `~${p.dynamic_vnd.toLocaleString('vi-VN')} ₫ ($${p.price_original})`}
                  </strong>
                </div>

                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Vật phẩm: {p.items_received.join(' · ')}
                </div>
                <div style={{ fontSize: '0.81rem', color: 'var(--text-muted)' }}>
                  Nhận định: {p.advisor_note}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
