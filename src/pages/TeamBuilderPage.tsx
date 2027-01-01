import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Layers,
  ShieldAlert,
  Swords,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { RarityBadge, StarBar } from '../components/GameBadges';
import type { CaseRarity, LineupSlot, TeamModeKey } from '../types/schemas';
import styles from './PageCommon.module.css';

export function TeamBuilderPage() {
  const { data, updateFile } = useHubData();
  const [selectedMode, setSelectedMode] = useState<TeamModeKey>('pve');
  const [editingLineupType, setEditingLineupType] = useState<
    'current_lineup' | 'target_lineup' | null
  >(null);

  const roster = data?.roster ?? null;
  const teams = data?.teams ?? null;

  const activePlan = useMemo(() => {
    if (!teams || teams.modes.length === 0) return null;
    return teams.modes.find((m) => m.mode === selectedMode) || teams.modes[0];
  }, [teams, selectedMode]);

  const rosterLookup = useMemo(() => {
    const map = new Map<
      string,
      { status: 'in_use' | 'benched' | 'unowned'; stars: number; rarity: CaseRarity }
    >();
    if (!roster) return map;
    for (const c of roster.characters) {
      map.set(c.name.trim().toLowerCase(), {
        status: c.ownership_status,
        stars: c.stars,
        rarity: c.rarity,
      });
    }
    return map;
  }, [roster]);

  const targetReadiness = useMemo(() => {
    if (!activePlan) {
      return { owned: 0, starReady: 0, missingNames: [] as string[], total: 0 };
    }
    let owned = 0;
    let starReady = 0;
    const missingNames: string[] = [];
    for (const slot of activePlan.target_lineup) {
      const m = rosterLookup.get(slot.character_name.trim().toLowerCase());
      if (!m || m.status === 'unowned') {
        missingNames.push(slot.character_name);
      } else {
        owned += 1;
        if (m.stars >= slot.recommended_stars) {
          starReady += 1;
        }
      }
    }
    return {
      owned,
      starReady,
      missingNames,
      total: activePlan.target_lineup.length,
    };
  }, [activePlan, rosterLookup]);

  if (!data || !roster || !teams || !activePlan) return null;

  const handleUpdateSlot = (
    lineupKey: 'current_lineup' | 'target_lineup',
    slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
    patch: Partial<LineupSlot>
  ) => {
    updateFile('teams', (prev) => ({
      ...prev,
      data_origin: 'user_confirmed',
      modes: prev.modes.map((m) =>
        m.mode === activePlan.mode
          ? {
              ...m,
              [lineupKey]: m[lineupKey].map((s) =>
                s.slot === slotNumber ? { ...s, ...patch } : s
              ),
            }
          : m
      ),
    }));
  };

  const renderSlotBadge = (charName: string, recStars: number) => {
    const match = rosterLookup.get(charName.trim().toLowerCase());
    if (!match || match.status === 'unowned') {
      return (
        <span className={`${styles.pill} ${styles.pillCrimson}`}>
          Còn thiếu (Tích Banner)
        </span>
      );
    }
    if (match.status === 'benched') {
      return (
        <span className={`${styles.pill} ${styles.pillSky} mono-num`}>
          Kho ({match.stars}★ Dự bị)
        </span>
      );
    }
    const meetsStars = match.stars >= recStars;
    return (
      <span
        className={`${styles.pill} ${meetsStars ? styles.pillEmerald : styles.pillAmber} mono-num`}
      >
        {match.stars}★ {meetsStars ? '✓ Đạt mốc' : `/ Mục tiêu ${recStars}★`}
      </span>
    );
  };

  const renderSlotCard = (
    lineupKey: 'current_lineup' | 'target_lineup',
    isEditing: boolean,
    s: LineupSlot,
    isFront: boolean
  ) => {
    const match = rosterLookup.get(s.character_name.trim().toLowerCase());
    return (
      <div
        key={s.slot}
        className={`${styles.slotBox} ${isFront ? styles.slotFront : styles.slotBack}`}
      >
        <div className={styles.rowTop}>
          <div className={styles.tagRow}>
            <span
              className={styles.orderDiamond}
              title={`Thứ tự ra chiêu #${s.action_order}`}
            >
              {s.action_order}
            </span>
            <span className={`${styles.pill} mono-num`}>Ô #{s.slot}</span>
            {match && <RarityBadge rarity={match.rarity} />}
          </div>
          {renderSlotBadge(s.character_name, s.recommended_stars)}
        </div>
        {isEditing ? (
          <>
            <input
              type="text"
              className="input-field"
              list="roster-case-names"
              aria-label={`Tên Case ô ${s.slot}`}
              value={s.character_name}
              onChange={(e) =>
                handleUpdateSlot(lineupKey, s.slot, {
                  character_name: e.target.value,
                })
              }
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <input
                type="number"
                min={1}
                max={6}
                className="input-field mono-num"
                title="Thứ tự ra chiêu (1–6)"
                aria-label={`Thứ tự ra chiêu ô ${s.slot}`}
                value={s.action_order}
                onChange={(e) =>
                  handleUpdateSlot(lineupKey, s.slot, {
                    action_order: Math.max(
                      1,
                      Math.min(6, Number(e.target.value) || 1)
                    ),
                  })
                }
              />
              <input
                type="number"
                min={0}
                max={7}
                className="input-field mono-num"
                title="Số sao mục tiêu (0–7★)"
                aria-label={`Sao mục tiêu ô ${s.slot}`}
                value={s.recommended_stars}
                onChange={(e) =>
                  handleUpdateSlot(lineupKey, s.slot, {
                    recommended_stars: Math.max(
                      0,
                      Math.min(7, Number(e.target.value) || 0)
                    ),
                  })
                }
              />
            </div>
            <input
              type="text"
              className="input-field"
              aria-label={`Nhiệm vụ ô ${s.slot}`}
              value={s.slot_duty}
              onChange={(e) =>
                handleUpdateSlot(lineupKey, s.slot, {
                  slot_duty: e.target.value,
                })
              }
            />
          </>
        ) : (
          <>
            <div className={styles.rowTop}>
              <strong style={{ fontSize: '0.98rem', fontFamily: 'var(--font-display)' }}>
                {s.character_name}
              </strong>
              <StarBar stars={match ? match.stars : 0} />
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {s.slot_duty}
            </p>
          </>
        )}
      </div>
    );
  };

  const renderFormationCard = (
    title: string,
    lineupKey: 'current_lineup' | 'target_lineup',
    slots: LineupSlot[]
  ) => {
    const isEditing = editingLineupType === lineupKey;
    const frontRow = slots.filter((s) => s.slot <= 3);
    const backRow = slots.filter((s) => s.slot >= 4);

    return (
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{title}</h2>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() =>
              setEditingLineupType(isEditing ? null : lineupKey)
            }
          >
            {isEditing ? 'Xong' : 'Chỉnh vị trí'}
          </button>
        </div>

        <div className={styles.battlefieldHeader}>
          <span>Hàng Trước — Tiền Tuyến (Slot 1 · 2 · 3)</span>
          <span>♦ = Lượt ra chiêu</span>
        </div>
        <div className={styles.formationGrid} style={{ marginBottom: '14px' }}>
          {frontRow.map((s) => renderSlotCard(lineupKey, isEditing, s, true))}
        </div>

        <div className={styles.battlefieldHeader}>
          <span>Hàng Sau — Carry & Hồi Nộ (Slot 4 · 5 · 6)</span>
          <span>Tuyến Bảo Vệ</span>
        </div>
        <div className={styles.formationGrid}>
          {backRow.map((s) => renderSlotCard(lineupKey, isEditing, s, false))}
        </div>
      </section>
    );
  };

  return (
    <div className={styles.pageStack}>
      <datalist id="roster-case-names">
        {roster.characters.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>

      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            Xây dựng & So sánh Đội hình theo Chế độ
          </h1>
          <p className={styles.pageSubtitle}>
            Đối chiếu trực tiếp với kho nhân vật (<code>roster.json</code>), sắp xếp Hàng trước / Hàng sau, thứ tự hành động và lộ trình nâng cấp lên đội hình mục tiêu.
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className={styles.tabPills}>
        {teams.modes.map((m) => (
          <button
            key={m.mode}
            id={`btn-team-mode-${m.mode}`}
            type="button"
            className={`${styles.tabPillBtn} ${activePlan.mode === m.mode ? styles.tabPillActive : ''}`}
            onClick={() => setSelectedMode(m.mode)}
          >
            {m.mode_label}
          </button>
        ))}
      </div>

      {/* Mode Overview Banner + Readiness Summary */}
      <section className="surface-card">
        <div className={styles.rowTop}>
          <h2 className={styles.sectionTitle}>
            <Swords size={18} color="var(--accent-crimson)" />
            {activePlan.mode_label}
          </h2>
          <div className={styles.tagRow}>
            {activePlan.active_relics.map((rel) => (
              <span key={rel} className={`${styles.pill} ${styles.pillAmber}`}>
                {rel}
              </span>
            ))}
          </div>
        </div>
        <p
          style={{
            marginTop: '8px',
            fontSize: '0.88rem',
            color: 'var(--text-secondary)',
          }}
        >
          {activePlan.description}
        </p>

        <div className={styles.tagRow} style={{ marginTop: '12px' }}>
          <span className={`${styles.pill} ${styles.pillEmerald} mono-num`}>
            Sở hữu đội mục tiêu: {targetReadiness.owned}/{targetReadiness.total} tướng
          </span>
          <span className={`${styles.pill} ${styles.pillSky} mono-num`}>
            Đạt mốc sao mục tiêu: {targetReadiness.starReady}/{targetReadiness.total}
          </span>
          {targetReadiness.missingNames.length > 0 ? (
            <span className={`${styles.pill} ${styles.pillCrimson}`}>
              Còn thiếu: {targetReadiness.missingNames.join(', ')}
            </span>
          ) : (
            <span className={`${styles.pill} ${styles.pillEmerald}`}>
              Đủ khung 6/6 tướng mục tiêu ✓
            </span>
          )}
        </div>
      </section>

      {/* Current vs Target Lineup Comparison */}
      <div className={styles.twoCol}>
        {renderFormationCard(
          'Đội hình Hiện tại (Current Lineup)',
          'current_lineup',
          activePlan.current_lineup
        )}
        {renderFormationCard(
          'Đội hình Nâng cấp Mục tiêu (Target Lineup)',
          'target_lineup',
          activePlan.target_lineup
        )}
      </div>

      {/* Synergy, Weaknesses, Substitutions & Upgrade Steps */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Layers size={18} color="var(--accent-emerald)" />
              Cơ chế Phối hợp & Lộ trình Thay tướng
            </h2>
          </div>
          <p
            style={{
              fontSize: '0.86rem',
              color: 'var(--text-secondary)',
              marginBottom: '14px',
            }}
          >
            {activePlan.synergy_mechanics}
          </p>

          <div className={styles.itemList}>
            {activePlan.upgrade_steps.map((step, idx) => (
              <div key={idx} className={styles.rowCard}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <CheckCircle2
                    size={16}
                    color="var(--accent-emerald)"
                    style={{ flexShrink: 0, marginTop: '2px' }}
                  />
                  <span style={{ fontSize: '0.85rem' }}>{step}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <ShieldAlert size={18} color="var(--accent-amber)" />
              Điểm yếu & Phương án Thay thế Khi Thiếu Tướng
            </h2>
          </div>

          <div className={styles.itemList}>
            {activePlan.weaknesses.map((w, i) => (
              <div key={i} className={styles.warningBox}>
                {w}
              </div>
            ))}

            {activePlan.substitutions.map((sub, idx) => (
              <div key={idx} className={styles.rowCard}>
                <div className={styles.rowTop}>
                  <strong>
                    <HelpCircle
                      size={14}
                      style={{ verticalAlign: 'text-bottom', marginRight: '5px' }}
                    />
                    Thiếu {sub.missing_character}
                  </strong>
                  <span className={`${styles.pill} ${styles.pillSky}`}>
                    <ArrowRight size={12} /> Thay bằng:{' '}
                    {sub.substitute_options.join(' / ')}
                  </span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {sub.tradeoff_note}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
