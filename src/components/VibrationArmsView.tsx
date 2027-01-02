import { useMemo, useState } from 'react';
import { Check, Search, Shield, Sparkles, Swords } from 'lucide-react';
import type {
  CatalogData,
  CharacterEntry,
  RosterData,
  VibrationArmTier,
} from '../types/schemas';
import {
  mergeCatalogWithRoster,
  upsertRosterCharacter,
} from '../utils/catalogHelpers';
import { CaseAvatar, ElementBadge, RarityBadge } from './GameBadges';
import styles from '../pages/PageCommon.module.css';

type ArmFilterScope =
  | 'ALL'
  | 'active_missing'
  | 'owned'
  | 'MR'
  | 'UR'
  | 'SSR'
  | 'SR_R';

const INITIAL_LIMIT = 48;

export function VibrationArmsView({
  roster,
  catalog,
  defaultLevel,
  onUpdateRoster,
}: {
  roster: RosterData;
  catalog: CatalogData | null;
  defaultLevel: number;
  onUpdateRoster: (updater: (prev: RosterData) => RosterData) => void;
}) {
  const [scope, setScope] = useState<ArmFilterScope>('ALL');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);

  const merged = useMemo(
    () => mergeCatalogWithRoster(roster.characters, catalog, defaultLevel),
    [roster.characters, catalog, defaultLevel]
  );

  const stats = useMemo(() => {
    const active = merged.filter((x) => x.entry.ownership_status === 'in_use');
    const activeExclusive = active.filter(
      (x) => x.entry.vibration_arm_owned && x.entry.vibration_arm_tier !== 'prototype'
    ).length;
    const totalOwned = merged.filter((x) => x.entry.vibration_arm_owned).length;
    const prototypeCount = merged.filter(
      (x) => x.entry.vibration_arm_owned && x.entry.vibration_arm_tier === 'prototype'
    ).length;
    const modifiedCount = merged.filter(
      (x) => x.entry.vibration_arm_owned && x.entry.vibration_arm_modified
    ).length;
    return {
      activeCount: active.length,
      activeExclusive,
      totalOwned,
      prototypeCount,
      modifiedCount,
    };
  }, [merged]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return merged.filter((item) => {
      const ch = item.entry;
      const arm = item.catalog?.exclusive_arm;
      if (scope === 'active_missing') {
        if (
          ch.ownership_status !== 'in_use' ||
          (ch.vibration_arm_owned && ch.vibration_arm_tier !== 'prototype')
        ) {
          return false;
        }
      } else if (scope === 'owned') {
        if (!ch.vibration_arm_owned) return false;
      } else if (scope === 'MR') {
        if (ch.rarity !== 'MR / Witch') return false;
      } else if (scope === 'UR') {
        if (ch.rarity !== 'UR' && ch.rarity !== 'Anniversary Edition UR') return false;
      } else if (scope === 'SSR') {
        if (ch.rarity !== 'SSR') return false;
      } else if (scope === 'SR_R') {
        if (ch.rarity !== 'SR' && ch.rarity !== 'R') return false;
      }

      if (q) {
        const hay = `${ch.name} ${ch.vibration_arm_name} ${arm?.name || ''} ${arm?.prototype_name || ''} ${arm?.skill_name || ''} ${arm?.skill_effect || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [merged, scope, search]);

  const handleSetArmState = (
    item: (typeof merged)[number],
    tier: VibrationArmTier,
    stars?: number,
    modified?: boolean
  ) => {
    const arm = item.catalog?.exclusive_arm;
    const isOwned = tier !== 'none';
    const nextName =
      tier === 'prototype' && arm?.prototype_name
        ? arm.prototype_name
        : tier === 'exclusive' && arm?.name
          ? arm.name
          : item.entry.vibration_arm_name || arm?.name || '';

    const updated: CharacterEntry = {
      ...item.entry,
      vibration_arm_name: nextName,
      vibration_arm_owned: isOwned,
      vibration_arm_tier: tier,
      vibration_arm_stars: isOwned ? (stars ?? item.entry.vibration_arm_stars) : 0,
      vibration_arm_modified: isOwned
        ? (modified ?? item.entry.vibration_arm_modified ?? false)
        : false,
      is_sample: false,
    };

    onUpdateRoster((prev) => ({
      ...prev,
      data_origin: 'user_confirmed',
      characters: upsertRosterCharacter(prev.characters, updated),
    }));
  };

  const visible =
    !showAll && filtered.length > 60 ? filtered.slice(0, INITIAL_LIMIT) : filtered;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Summary KPIs */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Trấn Đội Ra Trận</span>
            <Swords size={14} color="var(--accent-crimson)" />
          </div>
          <div className={styles.kpiValue}>
            {stats.activeExclusive}/{stats.activeCount}
          </div>
          <div className={styles.kpiSub}>Trấn chuẩn cho slot ra trận</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Kho Trấn (Storage)</span>
            <Shield size={14} color="var(--accent-gold-bright)" />
          </div>
          <div className={styles.kpiValue}>
            {stats.totalOwned}/{catalog?.total_cases ?? merged.length}
          </div>
          <div className={styles.kpiSub}>Kích link Showroom toàn đội</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Đang dùng Prototype SR</span>
            <Sparkles size={14} color="var(--accent-sky)" />
          </div>
          <div className={styles.kpiValue}>{stats.prototypeCount}</div>
          <div className={styles.kpiSub}>Cần nâng lên Trấn chuẩn</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Đã Cải tạo (Mod)</span>
            <Check size={14} color="var(--accent-emerald-bright)" />
          </div>
          <div className={styles.kpiValue}>{stats.modifiedCount}</div>
          <div className={styles.kpiSub}>Mở nội tại riêng MR / UR</div>
        </div>
      </div>

      {/* Filters */}
      <div className={styles.rowTop}>
        <div className={styles.segmentedBar} role="tablist" aria-label="Lọc Vibration Arms">
          {(
            [
              ['ALL', `Tất cả (${merged.length})`],
              ['active_missing', 'Đội chính thiếu'],
              ['owned', `Đã mở (${stats.totalOwned})`],
              ['MR', `MR (${catalog?.rarity_counts.MR ?? 0})`],
              ['UR', `UR (${catalog?.rarity_counts.UR ?? 0})`],
              ['SSR', `SSR (${catalog?.rarity_counts.SSR ?? 0})`],
              ['SR_R', `SR/R (${(catalog?.rarity_counts.SR ?? 0) + (catalog?.rarity_counts.R ?? 0)})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              id={`btn-arm-scope-${key}`}
              type="button"
              role="tab"
              aria-selected={scope === key}
              className={`${styles.segmentBtn} ${scope === key ? styles.segmentBtnActive : ''}`}
              onClick={() => {
                setScope(key);
                setShowAll(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '200px', flex: '1 1 220px' }}>
          <input
            id="input-arm-search"
            type="text"
            className="input-field"
            style={{ paddingRight: '32px' }}
            placeholder="Tìm tên Trấn, Case, kỹ năng..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
      </div>

      {/* Interactive Vibration Arm Cards */}
      {visible.length === 0 ? (
        <div className="surface-card" style={{ textAlign: 'center', padding: '26px' }}>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Không tìm thấy Vibration Arm nào khớp bộ lọc hiện tại.
          </p>
        </div>
      ) : (
        <div className={styles.caseGrid}>
          {visible.map((item) => {
            const ch = item.entry;
            const arm = item.catalog?.exclusive_arm;
            const armName = arm?.name || ch.vibration_arm_name || 'Chưa rõ tên Trấn';
            const protoName = arm?.prototype_name;
            const isModEligible =
              ch.rarity === 'MR / Witch' ||
              ch.rarity === 'UR' ||
              ch.rarity === 'Anniversary Edition UR';
            const currentTier: VibrationArmTier = ch.vibration_arm_owned
              ? (ch.vibration_arm_tier ?? 'exclusive')
              : 'none';

            return (
              <article key={item.id} className={styles.caseCard}>
                <div className={styles.caseCardHeader}>
                  <CaseAvatar
                    name={ch.name}
                    rarity={ch.rarity}
                    faction={ch.faction}
                    role={ch.role}
                    unowned={!ch.vibration_arm_owned}
                    size="md"
                  />
                  <div className={styles.caseCardInfo}>
                    <div className={styles.rowTop}>
                      <span className={styles.caseName} style={{ fontSize: '0.92rem' }}>
                        {armName}
                      </span>
                      <RarityBadge rarity={ch.rarity} />
                    </div>
                    <div className={styles.tagRow} style={{ marginTop: '3px' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        Case: <strong style={{ color: 'var(--text-primary)' }}>{ch.name}</strong>
                      </span>
                      <ElementBadge element={ch.element} />
                      {ch.ownership_status === 'in_use' && (
                        <span className={`${styles.pill} ${styles.pillEmerald}`}>
                          Ra trận
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Vibration Skill Effect */}
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', flex: 1, lineHeight: 1.42 }}>
                  {arm?.skill_name && (
                    <strong style={{ color: 'var(--accent-gold-bright)' }}>
                      {arm.skill_name}:{' '}
                    </strong>
                  )}
                  {arm?.skill_effect || 'Vibration Arm độc quyền giúp tăng mạnh chỉ số & cường hóa kỹ năng Case.'}
                  {protoName && (
                    <div style={{ marginTop: '4px', fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                      Bản phụ SR: {protoName}
                    </div>
                  )}
                </div>

                {/* Direct 1-Click Arm Selection Controls */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <div className={styles.tagRow} style={{ justifyContent: 'space-between' }}>
                    <div className={styles.segmentedBar} style={{ padding: '2px' }}>
                      <button
                        type="button"
                        className={`${styles.segmentBtn} ${currentTier === 'none' ? styles.segmentBtnActive : ''}`}
                        style={{ height: '24px', padding: '0 8px', fontSize: '0.71rem' }}
                        onClick={() => handleSetArmState(item, 'none')}
                      >
                        Chưa mở
                      </button>
                      {protoName && (
                        <button
                          type="button"
                          className={`${styles.segmentBtn} ${currentTier === 'prototype' ? styles.segmentBtnActive : ''}`}
                          style={{ height: '24px', padding: '0 8px', fontSize: '0.71rem' }}
                          onClick={() => handleSetArmState(item, 'prototype')}
                        >
                          Proto SR
                        </button>
                      )}
                      <button
                        type="button"
                        className={`${styles.segmentBtn} ${currentTier === 'exclusive' || currentTier === 'custom' ? styles.segmentBtnActive : ''}`}
                        style={{ height: '24px', padding: '0 8px', fontSize: '0.71rem' }}
                        onClick={() => handleSetArmState(item, 'exclusive')}
                      >
                        Trấn chuẩn
                      </button>
                    </div>

                    {ch.vibration_arm_owned && (
                      <select
                        className="select-field mono-num"
                        style={{ width: '68px', height: '28px', padding: '0 6px', fontSize: '0.74rem' }}
                        aria-label={`Số sao Trấn ${armName}`}
                        value={ch.vibration_arm_stars}
                        onChange={(e) =>
                          handleSetArmState(
                            item,
                            currentTier === 'none' ? 'exclusive' : currentTier,
                            Number(e.target.value)
                          )
                        }
                      >
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((st) => (
                          <option key={st} value={st}>
                            {st}★
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {ch.vibration_arm_owned && isModEligible && (
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.73rem',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(ch.vibration_arm_modified)}
                        onChange={(e) =>
                          handleSetArmState(
                            item,
                            currentTier,
                            ch.vibration_arm_stars,
                            e.target.checked
                          )
                        }
                      />
                      Đã Cải tạo (Modification · cộng hưởng thụ động toàn đội)
                    </label>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!showAll && filtered.length > visible.length && (
        <div style={{ textAlign: 'center', marginTop: '4px' }}>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowAll(true)}
          >
            Hiện toàn bộ {filtered.length} Vibration Arms (đang hiện {visible.length})
          </button>
        </div>
      )}
    </div>
  );
}
