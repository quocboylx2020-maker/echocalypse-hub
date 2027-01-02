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

type CatalogTab = 'packs' | 'channels';

const ROI_LABELS: Record<RoiTier, { text: string; cls: string }> = {
  must_buy: { text: 'Ưu tiên #1', cls: 'pillEmerald' },
  good_value: { text: 'Đáng mua', cls: 'pillSky' },
  situational: { text: 'Tình huống', cls: 'pillAmber' },
  trap_skip: { text: 'Bẫy ROI · Bỏ qua', cls: 'pillCrimson' },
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
  const [catalogTab, setCatalogTab] = useState<CatalogTab>('packs');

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
      {/* Compact Header + Quick Preset Bar */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Tối ưu Gói nạp & Kỷ luật Ngân sách</h1>
          <p className={styles.pageSubtitle}>
            So sánh GTarcade Web (+10% Joint Bills), Steam và Google Play; gợi ý giỏ mua khớp nút thắt CP.
          </p>
        </div>

        <div className={styles.segmentedBar} aria-label="Mốc ngân sách nhanh">
          {[0, 130000, 250000, 500000, 1000000].map((preset) => (
            <button
              key={preset}
              type="button"
              className={`${styles.segmentBtn} mono-num ${budgetInput === preset ? styles.segmentBtnActive : ''}`}
              onClick={() => setBudgetInput(preset)}
            >
              {preset === 0
                ? '0 ₫'
                : `${(preset / 1000).toLocaleString('vi-VN')}k`}
            </button>
          ))}
        </div>
      </div>

      {/* Budget Simulator Controls */}
      <section className="surface-card" style={{ padding: '15px 16px' }}>
        <div className={styles.formGrid}>
          <label className={styles.fieldLabel}>
            <span>Ngân sách đợt này (VNĐ)</span>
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
              <option value="month">Theo tháng (Thẻ tháng)</option>
              <option value="banner">Theo đợt Banner UR/MR</option>
              <option value="week">Ngắn hạn trong tuần</option>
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
              <option value="long_term">Tích Iridimorphite dài hạn</option>
              <option value="pulls">Đủ lượt quay Banner / Trấn</option>
              <option value="gear_cp">Đẩy Vibration Arm / Chimera</option>
              <option value="star_up">Nâng sao đột phá chủ lực</option>
            </select>
          </label>

          <label className={styles.fieldLabel}>
            <span>Tỷ giá 1 USD (VNĐ)</span>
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
          className={styles.rowTop}
          style={{
            marginTop: '11px',
            paddingTop: '10px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              fontSize: '0.79rem',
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
            Tính cả gói In-Game ước tính (cần chụp ảnh shop xác minh)
          </label>

          <div className={styles.tagRow}>
            <span className={`${styles.pill} ${styles.pillAmber} mono-num`}>
              Số dư: {account.owned_joint_bills} JB
            </span>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              <Calculator size={12} style={{ verticalAlign: 'text-bottom', marginRight: '3px' }} />
              {packs.fx_reference_note}
            </span>
          </div>
        </div>
      </section>

      {/* Anti-FOMO Side-by-Side Comparison: Buy vs Hold */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Sparkles size={16} color="var(--accent-emerald)" />
              Kịch bản A · Đề xuất Giỏ Mua
            </h2>
            <span
              className={`${styles.pill} ${
                plan.verdict === 'hold_budget' ? styles.pillAmber : styles.pillEmerald
              } mono-num`}
            >
              Tổng chi: ~{plan.total_paid_vnd.toLocaleString('vi-VN')} ₫
            </span>
          </div>

          <div className={styles.infoBox} style={{ marginBottom: '12px' }}>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '3px' }}>
              {plan.verdict_headline}
            </div>
            <div style={{ color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {plan.verdict_explanation}
            </div>
            <div style={{ fontWeight: 600 }}>
              Thanh toán tối ưu: {plan.joint_bills_execution_plan}
            </div>
          </div>

          {plan.has_unverified_in_basket && (
            <div className={styles.warningBox} style={{ marginBottom: '12px' }}>
              <AlertTriangle
                size={13}
                style={{ verticalAlign: 'text-bottom', marginRight: '5px' }}
              />
              Có gói In-Game <strong>Chưa xác minh</strong>. Chụp ảnh cửa hàng gửi lệnh{' '}
              <code>parse-img</code> trước khi thanh toán.
            </div>
          )}

          <div className={styles.dividedList}>
            {plan.free_claims.map((fp) => (
              <div key={fp.id} className={styles.listRow} style={{ flexDirection: 'column', gap: '4px' }}>
                <div className={styles.rowTop} style={{ width: '100%' }}>
                  <strong style={{ fontSize: '0.84rem' }}>{fp.name}</strong>
                  <span className={`${styles.pill} ${styles.pillEmerald}`}>
                    0 ₫ · Nhận ngay
                  </span>
                </div>
                <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                  {fp.items_received.join(' · ')}
                </div>
              </div>
            ))}

            {plan.recommended_paid_basket.map((item) => (
              <div key={item.id} className={styles.listRow} style={{ flexDirection: 'column', gap: '6px' }}>
                <div className={styles.rowTop} style={{ width: '100%' }}>
                  <div className={styles.tagRow}>
                    <strong style={{ fontSize: '0.86rem' }}>{item.name}</strong>
                    <VerifiedBadge status={item.verified_status} />
                  </div>

                  <div className={styles.tagRow}>
                    <span className={`${styles.pill} ${styles.pillAmber} mono-num`}>
                      ~{item.dynamic_vnd.toLocaleString('vi-VN')} ₫ (${item.price_original})
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      title="Ghi vào sổ chi tiêu tháng"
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
                      <PlusCircle size={12} />
                      Ghi chi
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {item.joint_bills_cost ? `Trừ ${item.joint_bills_cost} JB · ` : ''}
                  {item.advisor_note}
                </div>

                {item.matched_bottlenecks.length > 0 && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--accent-emerald-bright)' }}>
                    <CheckCircle
                      size={12}
                      style={{ verticalAlign: 'text-bottom', marginRight: '4px' }}
                    />
                    Gỡ nút thắt: {item.matched_bottlenecks.join('; ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <section className="surface-card">
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <ShieldOff size={16} color="var(--accent-sky)" />
                Kịch bản B · Giữ Ngân Sách (0 ₫)
              </h2>
            </div>

            <div className={styles.dividedList} style={{ marginBottom: '10px' }}>
              {plan.hold_scenario_comparison.benefits.map((b, i) => (
                <div key={i} className={styles.listRow}>
                  <span style={{ fontSize: '0.81rem', color: 'var(--text-secondary)' }}>
                    {b}
                  </span>
                </div>
              ))}
            </div>

            <div className={styles.warningBox}>
              <strong>Nên dừng nạp khi:</strong>{' '}
              {plan.hold_scenario_comparison.when_to_choose_hold}
            </div>
          </section>

          {/* Monthly Spending Discipline Card */}
          <section className="surface-card">
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>
                <Wallet size={16} color="var(--accent-amber)" />
                Kỷ luật Chi tiêu Tháng ({monthRatio}%)
              </h3>
              <div className={styles.tagRow}>
                <span className="mono-num" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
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

            <div className={styles.formGrid} style={{ marginBottom: '8px' }}>
              <input
                type="text"
                className="input-field"
                placeholder="Tên gói vừa mua..."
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
              <PlusCircle size={13} />
              Ghi giao dịch
            </button>

            {packs.spending_history.length > 0 && (
              <div className={styles.dividedList} style={{ marginTop: '12px' }}>
                {packs.spending_history.map((tx) => (
                  <div key={tx.id} className={styles.listRow}>
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                        {tx.pack_name}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {tx.channel} · {tx.date}
                      </div>
                    </div>
                    <div className={styles.tagRow}>
                      <strong className="mono-num" style={{ fontSize: '0.82rem' }}>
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
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Reference Data Tables: Pack ROI Ranking & 4 Global Channels */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className={styles.rowTop}>
          <div className={styles.segmentedBar} role="tablist" aria-label="Bảng dữ liệu gói nạp">
            <button
              type="button"
              role="tab"
              aria-selected={catalogTab === 'packs'}
              className={`${styles.segmentBtn} ${catalogTab === 'packs' ? styles.segmentBtnActive : ''}`}
              onClick={() => setCatalogTab('packs')}
            >
              Bảng Xếp hạng ROI Gói nạp
              <span className={styles.segmentCount}>{plan.all_ranked_packs.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={catalogTab === 'channels'}
              className={`${styles.segmentBtn} ${catalogTab === 'channels' ? styles.segmentBtnActive : ''}`}
              onClick={() => setCatalogTab('channels')}
            >
              So sánh 4 Kênh Nạp Global
              <span className={styles.segmentCount}>{packs.channels.length}</span>
            </button>
          </div>
        </div>

        {catalogTab === 'packs' ? (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Gói nạp & Vật phẩm</th>
                  <th>Phân loại</th>
                  <th>Giá quy đổi</th>
                  <th>Hiệu suất ROI</th>
                  <th>Đánh giá</th>
                  <th>Xác minh</th>
                </tr>
              </thead>
              <tbody>
                {plan.all_ranked_packs.map((p) => {
                  const tierMeta = ROI_LABELS[p.roi_tier];
                  const barPct = Math.min(
                    100,
                    Math.round((Math.min(p.value_ratio_score, 600) / 600) * 100)
                  );
                  return (
                    <tr
                      key={p.id}
                      style={
                        p.roi_tier === 'trap_skip'
                          ? { background: 'rgba(229, 72, 77, 0.05)' }
                          : undefined
                      }
                    >
                      <td style={{ minWidth: '240px', maxWidth: '380px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {p.name}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {p.items_received.join(' · ')}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {p.advisor_note}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className={styles.pill}>{p.category}</span>
                      </td>
                      <td className="mono-num" style={{ whiteSpace: 'nowrap', fontWeight: 600, color: 'var(--accent-gold-bright)' }}>
                        {p.dynamic_vnd === 0
                          ? p.currency === 'GT_POINTS'
                            ? '0 ₫ (GT Pts)'
                            : '0 ₫ (Free)'
                          : `~${p.dynamic_vnd.toLocaleString('vi-VN')} ₫`}
                        {p.price_original > 0 && p.currency === 'USD' && (
                          <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                            ${p.price_original}
                            {p.joint_bills_cost ? ` · ${p.joint_bills_cost} JB` : ''}
                          </div>
                        )}
                      </td>
                      <td style={{ minWidth: '115px' }}>
                        <div className="mono-num" style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: '4px' }}>
                          {p.value_ratio_score >= 900 ? 'FREE' : `${p.value_ratio_score}%`}
                          {p.equivalent_pulls_estimate > 0 && (
                            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                              {' '}· ~{p.equivalent_pulls_estimate} vé
                            </span>
                          )}
                        </div>
                        <div className={styles.progressTrack}>
                          <div
                            className={styles.progressFill}
                            style={{
                              width: `${barPct}%`,
                              background:
                                p.roi_tier === 'trap_skip'
                                  ? 'var(--accent-crimson)'
                                  : p.roi_tier === 'must_buy'
                                    ? 'var(--accent-emerald)'
                                    : 'var(--accent-amber)',
                            }}
                          />
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className={`${styles.pill} ${styles[tierMeta.cls]}`}>
                          {p.roi_tier === 'trap_skip' && <AlertTriangle size={11} />}
                          {tierMeta.text}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <VerifiedBadge status={p.verified_status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Kênh thanh toán</th>
                  <th>Thưởng nạp</th>
                  <th>Quy tắc Tích nạp & Phí</th>
                  <th>Xác minh</th>
                  <th>Nguồn</th>
                </tr>
              </thead>
              <tbody>
                {packs.channels.map((ch) => (
                  <tr key={ch.id}>
                    <td style={{ minWidth: '180px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {ch.name}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {ch.pros}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {ch.bonus_percent > 0 ? (
                        <span className={`${styles.pill} ${styles.pillEmerald} mono-num`}>
                          +{ch.bonus_percent}% Bonus
                        </span>
                      ) : (
                        <span className={styles.pill}>0% (Chuẩn)</span>
                      )}
                    </td>
                    <td style={{ minWidth: '250px' }}>
                      <div style={{ fontSize: '0.78rem', color: 'var(--accent-gold-bright)' }}>
                        {ch.cumulative_rule_note}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        {ch.fee_fx_warning}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <VerifiedBadge status={ch.verified_status} />
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <a
                        href={ch.source_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          fontSize: '0.77rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        Mở <ExternalLink size={12} />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
