import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Edit3,
  Layers,
  Link2,
  ShieldAlert,
  Sparkles,
  Swords,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { shortRarityLabel } from '../utils/catalogHelpers';
import { CaseAvatar, ElementBadge, StarBar } from '../components/GameBadges';
import { Modal } from '../components/Modal';
import type {
  CaseElement,
  CaseRarity,
  CaseRole,
  GlobalFaction,
  LineupSlot,
  TeamModeKey,
} from '../types/schemas';
import styles from './PageCommon.module.css';

type LineupViewFilter = 'both' | 'current_lineup' | 'target_lineup';

interface RosterMeta {
  status: 'in_use' | 'benched' | 'unowned';
  stars: number;
  rarity: CaseRarity;
  element?: CaseElement;
  faction: GlobalFaction;
  role: CaseRole;
  armName: string;
  bondPartners: string[];
}

export function TeamBuilderPage() {
  const { data, catalog, updateFile } = useHubData();
  const [selectedMode, setSelectedMode] = useState<TeamModeKey>('pve');
  const [viewFilter, setViewFilter] = useState<LineupViewFilter>('both');
  const [editingModalLineup, setEditingModalLineup] = useState<
    'current_lineup' | 'target_lineup' | null
  >(null);

  const roster = data?.roster ?? null;
  const teams = data?.teams ?? null;

  const activePlan = useMemo(() => {
    if (!teams || teams.modes.length === 0) return null;
    return teams.modes.find((m) => m.mode === selectedMode) || teams.modes[0];
  }, [teams, selectedMode]);

  const rosterLookup = useMemo(() => {
    const map = new Map<string, RosterMeta>();
    // Seed with all 177 catalog Cases first so target/unowned characters show true metadata
    if (catalog) {
      for (const cat of catalog.cases) {
        map.set(cat.name.trim().toLowerCase(), {
          status: 'unowned',
          stars: 0,
          rarity: cat.rarity,
          element: cat.element,
          faction: cat.faction,
          role: cat.role,
          armName: cat.exclusive_arm.name,
          bondPartners: cat.bond_partners,
        });
      }
    }
    if (roster) {
      for (const c of roster.characters) {
        const key = c.name.trim().toLowerCase();
        const catMeta = map.get(key);
        map.set(key, {
          status: c.ownership_status,
          stars: c.stars,
          rarity: c.rarity,
          element: c.element ?? catMeta?.element,
          faction: c.faction,
          role: c.role,
          armName: c.vibration_arm_name || catMeta?.armName || '',
          bondPartners: catMeta?.bondPartners || [],
        });
      }
    }
    return map;
  }, [roster, catalog]);

  const allSelectableNames = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    if (roster) {
      for (const c of roster.characters) {
        const k = c.name.trim().toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          names.push(c.name);
        }
      }
    }
    if (catalog) {
      for (const c of catalog.cases) {
        const k = c.name.trim().toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          names.push(c.name);
        }
      }
    }
    return names;
  }, [roster, catalog]);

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

  const ownedNamesSet = new Set(
    roster.characters
      .filter((c) => c.ownership_status !== 'unowned')
      .map((c) => c.name.trim().toLowerCase())
  );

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

  const renderSlotStatusPill = (charName: string, recStars: number) => {
    const match = rosterLookup.get(charName.trim().toLowerCase());
    if (!match || match.status === 'unowned') {
      return (
        <span className={`${styles.pill} ${styles.pillCrimson}`}>
          Chưa có · Mục tiêu {recStars}★
        </span>
      );
    }
    if (match.status === 'benched') {
      return (
        <span className={`${styles.pill} ${styles.pillSky} mono-num`}>
          Dự bị ({match.stars}★)
        </span>
      );
    }
    const meetsStars = match.stars >= recStars;
    return (
      <span
        className={`${styles.pill} ${meetsStars ? styles.pillEmerald : styles.pillAmber} mono-num`}
      >
        {meetsStars ? `${match.stars}★ Đạt chuẩn` : `${match.stars}★ → ${recStars}★`}
      </span>
    );
  };

  const renderSlotTile = (
    s: LineupSlot,
    isFront: boolean,
    teamNamesLower: Set<string>
  ) => {
    const match = rosterLookup.get(s.character_name.trim().toLowerCase());
    const unowned = !match || match.status === 'unowned';
    const activeLinks = match
      ? match.bondPartners.filter((p) => teamNamesLower.has(p.trim().toLowerCase())).length
      : 0;

    return (
      <div
        key={s.slot}
        className={`${styles.slotBox} ${isFront ? styles.slotFront : styles.slotBack}`}
      >
        <div className={styles.rowTop}>
          <span className={styles.pill} style={{ fontSize: '0.67rem' }}>
            Ô #{s.slot}
          </span>
          <div className={styles.tagRow} style={{ gap: '4px' }}>
            {activeLinks > 0 && (
              <span
                className={`${styles.pill} ${styles.pillSky}`}
                style={{ fontSize: '0.63rem', padding: '1px 5px' }}
                title={`Có ${activeLinks} tướng duyên phận cùng đội hình`}
              >
                <Link2 size={9} /> ×{activeLinks}
              </span>
            )}
            <span
              className={styles.orderBadge}
              title={`Ra chiêu lượt ${s.action_order}`}
            >
              Lượt {s.action_order}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
          <CaseAvatar
            name={s.character_name}
            rarity={match?.rarity ?? 'UR'}
            faction={match?.faction ?? 'Special / Other'}
            role={match?.role}
            unowned={unowned}
            size="sm"
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '0.88rem',
                color: unowned ? 'var(--text-secondary)' : 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
              title={s.character_name}
            >
              {s.character_name}
            </div>
            <div className={styles.tagRow} style={{ gap: '4px' }}>
              <StarBar stars={match ? match.stars : 0} />
              <ElementBadge element={match?.element} />
            </div>
          </div>
        </div>

        <div>{renderSlotStatusPill(s.character_name, s.recommended_stars)}</div>

        <p
          style={{
            fontSize: '0.74rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.38,
          }}
        >
          {s.slot_duty}
        </p>
      </div>
    );
  };

  const renderFormationBoard = (
    title: string,
    subtitleTag: string,
    lineupKey: 'current_lineup' | 'target_lineup',
    slots: LineupSlot[]
  ) => {
    const teamNamesLower = new Set(
      slots.map((x) => x.character_name.trim().toLowerCase())
    );
    const frontRow = slots.filter((s) => s.slot <= 3);
    const backRow = slots.filter((s) => s.slot >= 4);

    return (
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <div className={styles.tagRow}>
            <h2 className={styles.sectionTitle}>{title}</h2>
            <span
              className={`${styles.pill} ${
                lineupKey === 'target_lineup' ? styles.pillAmber : styles.pillSky
              }`}
            >
              {subtitleTag}
            </span>
          </div>
          <button
            type="button"
            id={`btn-edit-${lineupKey}`}
            className="btn btn-sm btn-ghost"
            onClick={() => setEditingModalLineup(lineupKey)}
          >
            <Edit3 size={13} />
            Chỉnh vị trí
          </button>
        </div>

        <div className={styles.battlefieldHeader}>
          <span>Tiền tuyến · Hàng trước (Ô 1–3)</span>
          <span>Đỡ đòn & Mở giao tranh</span>
        </div>
        <div className={styles.formationGrid} style={{ marginBottom: '12px' }}>
          {frontRow.map((s) => renderSlotTile(s, true, teamNamesLower))}
        </div>

        <div className={styles.battlefieldHeader}>
          <span>Hậu tuyến · Hàng sau (Ô 4–6)</span>
          <span>Chủ lực & Hồi nộ</span>
        </div>
        <div className={styles.formationGrid}>
          {backRow.map((s) => renderSlotTile(s, false, teamNamesLower))}
        </div>
      </section>
    );
  };

  const modalSlots =
    editingModalLineup === 'current_lineup'
      ? activePlan.current_lineup
      : editingModalLineup === 'target_lineup'
        ? activePlan.target_lineup
        : [];

  return (
    <div className={styles.pageStack}>
      <datalist id="roster-case-names">
        {allSelectableNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* Header + Mode Segmented Control */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Đội hình Chiến thuật 6 Vị trí</h1>
          <p className={styles.pageSubtitle}>
            Chọn từ toàn bộ {catalog?.total_cases ?? roster.characters.length} Case Global, tự kiểm tra Link duyên phận và lộ trình nâng cấp.
          </p>
        </div>

        <div className={styles.segmentedBar} role="tablist" aria-label="Hiển thị đội hình">
          <button
            type="button"
            className={`${styles.segmentBtn} ${viewFilter === 'both' ? styles.segmentBtnActive : ''}`}
            onClick={() => setViewFilter('both')}
          >
            So sánh đôi
          </button>
          <button
            type="button"
            className={`${styles.segmentBtn} ${viewFilter === 'current_lineup' ? styles.segmentBtnActive : ''}`}
            onClick={() => setViewFilter('current_lineup')}
          >
            Đội hiện tại
          </button>
          <button
            type="button"
            className={`${styles.segmentBtn} ${viewFilter === 'target_lineup' ? styles.segmentBtnActive : ''}`}
            onClick={() => setViewFilter('target_lineup')}
          >
            Đội mục tiêu
          </button>
        </div>
      </div>

      {/* Mode Selector Bar */}
      <div className={styles.segmentedBar} role="tablist" aria-label="Chế độ chơi">
        {teams.modes.map((m) => (
          <button
            key={m.mode}
            id={`btn-team-mode-${m.mode}`}
            type="button"
            role="tab"
            aria-selected={activePlan.mode === m.mode}
            className={`${styles.segmentBtn} ${activePlan.mode === m.mode ? styles.segmentBtnActive : ''}`}
            onClick={() => setSelectedMode(m.mode)}
          >
            {m.mode_label}
          </button>
        ))}
      </div>

      {/* Compact Mode Readiness Strip */}
      <section className="surface-card" style={{ padding: '14px 16px' }}>
        <div className={styles.rowTop}>
          <div className={styles.tagRow}>
            <Swords size={16} color="var(--accent-crimson)" />
            <strong style={{ fontSize: '0.92rem' }}>{activePlan.mode_label}</strong>
            <span className={`${styles.pill} ${styles.pillEmerald} mono-num`}>
              Sở hữu {targetReadiness.owned}/{targetReadiness.total}
            </span>
            <span className={`${styles.pill} ${styles.pillSky} mono-num`}>
              Đạt sao {targetReadiness.starReady}/{targetReadiness.total}
            </span>
            {targetReadiness.missingNames.length > 0 && (
              <span className={`${styles.pill} ${styles.pillCrimson}`}>
                Thiếu: {targetReadiness.missingNames.join(', ')}
              </span>
            )}
          </div>

          <div className={styles.tagRow}>
            {activePlan.active_relics.map((rel) => (
              <span key={rel} className={`${styles.pill} ${styles.pillAmber}`}>
                <Sparkles size={11} />
                {rel}
              </span>
            ))}
          </div>
        </div>

        <p
          style={{
            marginTop: '6px',
            fontSize: '0.81rem',
            color: 'var(--text-secondary)',
          }}
        >
          {activePlan.description}
        </p>
      </section>

      {/* Formation Grids */}
      {viewFilter === 'both' ? (
        <div className={styles.twoCol}>
          {renderFormationBoard(
            'Đội hình Hiện tại',
            'Đang vận hành',
            'current_lineup',
            activePlan.current_lineup
          )}
          {renderFormationBoard(
            'Đội hình Mục tiêu',
            'Chuẩn Meta Global',
            'target_lineup',
            activePlan.target_lineup
          )}
        </div>
      ) : viewFilter === 'current_lineup' ? (
        renderFormationBoard(
          'Đội hình Hiện tại',
          'Đang vận hành',
          'current_lineup',
          activePlan.current_lineup
        )
      ) : (
        renderFormationBoard(
          'Đội hình Mục tiêu',
          'Chuẩn Meta Global',
          'target_lineup',
          activePlan.target_lineup
        )
      )}

      {/* Synergy & Substitutions */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Layers size={16} color="var(--accent-emerald)" />
              Chuỗi Phối hợp & Thứ tự Nâng cấp
            </h2>
          </div>

          <div className={styles.infoBox} style={{ marginBottom: '12px' }}>
            {activePlan.synergy_mechanics}
          </div>

          <div className={styles.dividedList}>
            {activePlan.upgrade_steps.map((step, idx) => (
              <div key={idx} className={styles.listRow}>
                <div style={{ display: 'flex', gap: '9px', alignItems: 'flex-start' }}>
                  <CheckCircle2
                    size={15}
                    color="var(--accent-emerald)"
                    style={{ flexShrink: 0, marginTop: '2px' }}
                  />
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                    {step}
                  </span>
                </div>
                <span className={`${styles.pill} mono-num`}>B{idx + 1}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <ShieldAlert size={16} color="var(--accent-amber)" />
              Điểm yếu & Phương án Thay tướng
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
            {activePlan.weaknesses.map((w, i) => (
              <div key={i} className={styles.warningBox}>
                {w}
              </div>
            ))}
          </div>

          <div className={styles.dividedList}>
            {activePlan.substitutions.map((sub, idx) => (
              <div key={idx} className={styles.listRow} style={{ flexDirection: 'column', gap: '5px' }}>
                <div className={styles.rowTop} style={{ width: '100%' }}>
                  <strong style={{ fontSize: '0.84rem' }}>
                    Khi thiếu {sub.missing_character}
                  </strong>
                  <span className={`${styles.pill} ${styles.pillSky}`}>
                    <ArrowRight size={11} /> {sub.substitute_options.join(' / ')}
                  </span>
                </div>
                <p style={{ fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
                  {sub.tradeoff_note}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Modal Editor with Grouped 177-Case Quick Picker */}
      <Modal
        open={editingModalLineup !== null}
        title={
          editingModalLineup === 'current_lineup'
            ? `Chỉnh Đội hình Hiện tại — ${activePlan.mode_label}`
            : `Chỉnh Đội hình Mục tiêu — ${activePlan.mode_label}`
        }
        wide
        onClose={() => setEditingModalLineup(null)}
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditingModalLineup(null)}
          >
            Hoàn tất
          </button>
        }
      >
        {editingModalLineup && (
          <div className={styles.dividedList}>
            {modalSlots.map((s) => (
              <div
                key={s.slot}
                className={styles.listRow}
                style={{ flexDirection: 'column', gap: '8px' }}
              >
                <div className={styles.rowTop} style={{ width: '100%' }}>
                  <span className={`${styles.pill} ${s.slot <= 3 ? styles.pillCrimson : styles.pillAmber}`}>
                    Ô #{s.slot} · {s.slot <= 3 ? 'Hàng trước' : 'Hàng sau'}
                  </span>
                  <span className="mono-num" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Chọn từ {allSelectableNames.length} Case Global
                  </span>
                </div>

                <div className={styles.formGrid} style={{ width: '100%' }}>
                  <label className={styles.fieldLabel}>
                    <span>Chọn nhanh Case (Global)</span>
                    <select
                      className="select-field"
                      aria-label={`Chọn nhanh Case ô ${s.slot}`}
                      value={s.character_name}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleUpdateSlot(editingModalLineup, s.slot, {
                            character_name: e.target.value,
                          });
                        }
                      }}
                    >
                      <option value={s.character_name}>{s.character_name}</option>
                      <optgroup label="Đang sở hữu (Trong kho)">
                        {roster.characters
                          .filter((c) => c.ownership_status !== 'unowned')
                          .map((c) => (
                            <option key={`own-${c.id}`} value={c.name}>
                              {c.name} ({shortRarityLabel(c.rarity)} {c.stars}★)
                            </option>
                          ))}
                      </optgroup>
                      {catalog &&
                        (['MR / Witch', 'UR', 'SSR', 'SR', 'R'] as CaseRarity[]).map((rar) => (
                          <optgroup key={rar} label={`${rar}`}>
                            {catalog.cases
                              .filter(
                                (c) =>
                                  c.rarity === rar &&
                                  !ownedNamesSet.has(c.name.trim().toLowerCase())
                              )
                              .map((c) => (
                                <option key={`cat-${c.id}`} value={c.name}>
                                  {c.name} ({shortRarityLabel(c.rarity)} · {c.exclusive_arm.name})
                                </option>
                              ))}
                          </optgroup>
                        ))}
                    </select>
                  </label>

                  <label className={styles.fieldLabel}>
                    <span>Hoặc gõ tên Case</span>
                    <input
                      type="text"
                      className="input-field"
                      list="roster-case-names"
                      aria-label={`Tên Case ô ${s.slot}`}
                      value={s.character_name}
                      onChange={(e) =>
                        handleUpdateSlot(editingModalLineup, s.slot, {
                          character_name: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label className={styles.fieldLabel}>
                    <span>Lượt ra chiêu (1–6)</span>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      className="input-field mono-num"
                      aria-label={`Thứ tự ra chiêu ô ${s.slot}`}
                      value={s.action_order}
                      onChange={(e) =>
                        handleUpdateSlot(editingModalLineup, s.slot, {
                          action_order: Math.max(
                            1,
                            Math.min(6, Number(e.target.value) || 1)
                          ),
                        })
                      }
                    />
                  </label>

                  <label className={styles.fieldLabel}>
                    <span>Mốc sao mục tiêu (0–7★)</span>
                    <input
                      type="number"
                      min={0}
                      max={7}
                      className="input-field mono-num"
                      aria-label={`Sao mục tiêu ô ${s.slot}`}
                      value={s.recommended_stars}
                      onChange={(e) =>
                        handleUpdateSlot(editingModalLineup, s.slot, {
                          recommended_stars: Math.max(
                            0,
                            Math.min(7, Number(e.target.value) || 0)
                          ),
                        })
                      }
                    />
                  </label>
                </div>

                <label className={styles.fieldLabel} style={{ width: '100%' }}>
                  <span>Nhiệm vụ trong đội</span>
                  <input
                    type="text"
                    className="input-field"
                    aria-label={`Nhiệm vụ ô ${s.slot}`}
                    value={s.slot_duty}
                    onChange={(e) =>
                      handleUpdateSlot(editingModalLineup, s.slot, {
                        slot_duty: e.target.value,
                      })
                    }
                  />
                </label>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
