import { useMemo, useState } from 'react';
import {
  Heart,
  Minus,
  Network,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  CatalogData,
  CharacterEntry,
  GlobalFaction,
  RosterData,
} from '../types/schemas';
import {
  evaluateLeisureGroups,
  mergeCatalogWithRoster,
  upsertRosterCharacter,
} from '../utils/catalogHelpers';
import { CaseAvatar, ElementBadge, RarityBadge } from './GameBadges';
import styles from '../pages/PageCommon.module.css';

type LeisureMode = 'orgs' | 'affinity';
type OrgFilter = 'ALL' | 'activated' | 'with_active' | 'almost';
type AffinityFilter = 'owned' | 'in_use' | 'ALL';

const FACTIONS: GlobalFaction[] = [
  'Bifrost Industries',
  'Augustine Empire',
  'Nebu Alliance',
  'Eastrise',
  'Special / Other',
];

const INITIAL_LIMIT = 48;

export function LeisureCenterView({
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
  const [mode, setMode] = useState<LeisureMode>('orgs');
  const [orgFilter, setOrgFilter] = useState<OrgFilter>('ALL');
  const [affFilter, setAffFilter] = useState<AffinityFilter>('owned');
  const [factionFilter, setFactionFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showAllCases, setShowAllCases] = useState(false);

  const leisureSummary = useMemo(
    () => evaluateLeisureGroups(catalog, roster.characters),
    [catalog, roster.characters]
  );

  const mergedCases = useMemo(
    () => mergeCatalogWithRoster(roster.characters, catalog, defaultLevel),
    [roster.characters, catalog, defaultLevel]
  );

  const filteredOrgs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leisureSummary.groups.filter((g) => {
      if (orgFilter === 'activated' && !g.allOwned) return false;
      if (orgFilter === 'with_active' && !g.hasActive) return false;
      if (orgFilter === 'almost' && g.missingCount !== 1) return false;
      if (factionFilter !== 'ALL' && g.group.faction !== factionFilter) return false;
      if (q) {
        const hay = `${g.group.name} ${g.group.faction} ${g.group.member_names.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leisureSummary.groups, orgFilter, factionFilter, search]);

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedCases.filter((item) => {
      const ch = item.entry;
      if (affFilter === 'owned' && ch.ownership_status === 'unowned') return false;
      if (affFilter === 'in_use' && ch.ownership_status !== 'in_use') return false;
      if (factionFilter !== 'ALL' && ch.faction !== factionFilter) return false;
      if (q) {
        const hay = `${ch.name} ${ch.faction} ${(item.catalog?.costumes || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mergedCases, affFilter, factionFilter, search]);

  // Top 3 gift / unlock hints for Leisure Center
  const advisorHints = useMemo(() => {
    const hints: string[] = [];
    for (const g of leisureSummary.groups) {
      if (hints.length >= 3) break;
      if (g.allOwned && g.hasActive && g.bioChip.nextMilestone !== null) {
        const need = g.bioChip.nextMilestone - g.totalAffinity;
        hints.push(
          `Nhóm [${g.group.name}] đã mở Bio-Chip Lv.${g.bioChip.tier} — thêm ${need} cấp Affinity để lên mốc tiếp theo.`
        );
      } else if (g.hasActive && g.missingCount === 1) {
        const missing = g.members.find((m) => !m.owned);
        if (missing) {
          hints.push(
            `Nhóm [${g.group.name}] chỉ thiếu ${missing.name} (${missing.cat?.rarity || 'SSR'}) để kích Bio-Chip Power toàn đội.`
          );
        }
      }
    }
    return hints;
  }, [leisureSummary.groups]);

  const patchCharacter = (entry: CharacterEntry, patch: Partial<CharacterEntry>) => {
    const updated: CharacterEntry = {
      ...entry,
      ...patch,
      is_sample: false,
    };
    onUpdateRoster((prev) => ({
      ...prev,
      data_origin: 'user_confirmed',
      characters: upsertRosterCharacter(prev.characters, updated),
    }));
  };

  const adjustAffinity = (entry: CharacterEntry, delta: number) => {
    const next = Math.max(0, Math.min(30, (entry.affinity_level ?? 0) + delta));
    const ownership =
      entry.ownership_status === 'unowned' && next > 0
        ? 'benched'
        : entry.ownership_status;
    patchCharacter(entry, {
      affinity_level: next,
      ownership_status: ownership,
    });
  };

  const visibleCases =
    !showAllCases && filteredCases.length > 60
      ? filteredCases.slice(0, INITIAL_LIMIT)
      : filteredCases;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Top 4 Leisure Center KPI Cards */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Tướng đã mở</span>
            <Users size={14} color="var(--accent-sky)" />
          </div>
          <div className={styles.kpiValue}>
            {leisureSummary.ownedCount}/{catalog?.total_cases ?? 0}
          </div>
          <div className={styles.kpiSub}>Sẵn sàng tăng Affinity</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Tổng Cấp Thân Mật</span>
            <Heart size={14} color="var(--accent-crimson)" />
          </div>
          <div className={styles.kpiValue}>Lv.{leisureSummary.totalAffinityAll}</div>
          <div className={styles.kpiSub}>Cộng chỉ số toàn đội</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Bio-Chip Tổ Chức</span>
            <Network size={14} color="var(--accent-emerald-bright)" />
          </div>
          <div className={styles.kpiValue}>
            {leisureSummary.activatedCount}/{catalog?.leisure_groups.length ?? 0}
          </div>
          <div className={styles.kpiSub}>Organizational Chart</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Trang phục (+10%)</span>
            <Sparkles size={14} color="var(--accent-gold-bright)" />
          </div>
          <div className={styles.kpiValue}>{leisureSummary.costumeCount}</div>
          <div className={styles.kpiSub}>Cộng toàn bộ chỉ số Case</div>
        </div>
      </div>

      {/* Smart Gift Advisor Box */}
      {advisorHints.length > 0 && (
        <div className={styles.infoBox}>
          <strong style={{ display: 'block', marginBottom: '4px', color: 'var(--text-primary)' }}>
            Gợi ý Tối ưu Quà Affinity — Leisure Center
          </strong>
          <ul style={{ paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {advisorHints.map((h, i) => (
              <li key={i} style={{ fontSize: '0.78rem' }}>
                {h}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Mode Switcher + Search/Faction */}
      <div className={styles.rowTop}>
        <div className={styles.segmentedBar} role="tablist" aria-label="Chế độ Leisure Center">
          <button
            id="btn-leisure-mode-orgs"
            type="button"
            role="tab"
            aria-selected={mode === 'orgs'}
            className={`${styles.segmentBtn} ${mode === 'orgs' ? styles.segmentBtnActive : ''}`}
            onClick={() => setMode('orgs')}
          >
            <Network size={13} />
            Sơ đồ Tổ chức ({catalog?.leisure_groups.length ?? 0})
          </button>
          <button
            id="btn-leisure-mode-affinity"
            type="button"
            role="tab"
            aria-selected={mode === 'affinity'}
            className={`${styles.segmentBtn} ${mode === 'affinity' ? styles.segmentBtnActive : ''}`}
            onClick={() => setMode('affinity')}
          >
            <Heart size={13} />
            Thân mật & Skin
          </button>
        </div>

        <div
          className={styles.filterBar}
          style={{ flex: '1 1 320px', marginBottom: 0, width: '100%' }}
        >
          <select
            className="select-field"
            value={factionFilter}
            onChange={(e) => setFactionFilter(e.target.value)}
          >
            <option value="ALL">Tất cả Phe</option>
            {FACTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <div style={{ position: 'relative' }}>
            <input
              id="input-leisure-search"
              type="text"
              className="input-field"
              style={{ paddingRight: '30px' }}
              placeholder={mode === 'orgs' ? 'Tìm nhóm hoặc Case...' : 'Tìm Case, skin...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Search
              size={14}
              style={{
                position: 'absolute',
                right: '10px',
                top: '10px',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>
      </div>

      {/* MODE 1: Organizational Chart (Bio-Chip Power) */}
      {mode === 'orgs' && (
        <>
          <div className={styles.tabPills}>
            {(
              [
                ['ALL', `Tất cả (${leisureSummary.groups.length})`],
                ['activated', `Đã mở Bio-Chip (${leisureSummary.activatedCount})`],
                ['with_active', 'Có tướng Ra trận'],
                ['almost', 'Sắp mở (Thiếu 1)'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`${styles.tabPillBtn} ${orgFilter === k ? styles.tabPillActive : ''}`}
                onClick={() => setOrgFilter(k)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className={styles.twoCol}>
            {filteredOrgs.map((item) => (
              <section key={item.group.id} className="surface-card">
                <div className={styles.rowTop} style={{ marginBottom: '6px' }}>
                  <div className={styles.tagRow}>
                    <strong style={{ fontSize: '0.93rem' }}>{item.group.name}</strong>
                    <span className={styles.pill}>{item.group.faction}</span>
                  </div>
                  {item.allOwned ? (
                    <span className={`${styles.pill} ${styles.pillEmerald} mono-num`}>
                      Bio-Chip Lv.{item.bioChip.tier}
                    </span>
                  ) : (
                    <span className={`${styles.pill} ${item.missingCount === 1 ? styles.pillAmber : styles.pillCrimson} mono-num`}>
                      {item.ownedCount}/{item.members.length} · Thiếu {item.missingCount}
                    </span>
                  )}
                </div>

                {item.group.description && (
                  <p
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      marginBottom: '9px',
                      lineHeight: 1.4,
                    }}
                  >
                    {item.group.description}
                  </p>
                )}

                {/* Group Total Affinity Progress */}
                <div style={{ marginBottom: '10px' }}>
                  <div className={styles.rowTop} style={{ fontSize: '0.72rem', marginBottom: '4px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      Tổng Affinity nhóm: <strong className="mono-num">Lv.{item.totalAffinity}</strong>
                    </span>
                    <span className="mono-num" style={{ color: 'var(--text-muted)' }}>
                      {item.bioChip.nextMilestone !== null
                        ? `Mốc tiếp: Lv.${item.bioChip.nextMilestone}`
                        : 'Tối đa'}
                    </span>
                  </div>
                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressFill}
                      style={{
                        width: `${item.bioChip.progressPct}%`,
                        background: item.allOwned
                          ? 'var(--accent-emerald)'
                          : 'var(--accent-amber)',
                      }}
                    />
                  </div>
                </div>

                {/* Members Interactive List */}
                <div className={styles.dividedList}>
                  {item.members.map((m) => (
                    <div
                      key={m.id}
                      className={styles.listRow}
                      style={{ alignItems: 'center', padding: '7px 2px' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <CaseAvatar
                          name={m.name}
                          rarity={m.entry.rarity}
                          faction={m.entry.faction}
                          role={m.entry.role}
                          unowned={!m.owned}
                          size="sm"
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className={styles.tagRow} style={{ gap: '5px' }}>
                            <strong style={{ fontSize: '0.82rem' }}>{m.name}</strong>
                            <RarityBadge rarity={m.entry.rarity} />
                          </div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            {m.entry.ownership_status === 'in_use'
                              ? 'Đang ra trận'
                              : m.owned
                                ? 'Dự bị (Đã sở hữu)'
                                : 'Chưa sở hữu'}
                          </div>
                        </div>
                      </div>

                      {m.owned ? (
                        <div className={styles.tagRow} style={{ gap: '4px', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ width: '26px', height: '26px', padding: 0 }}
                            aria-label={`Giảm Affinity ${m.name}`}
                            onClick={() => adjustAffinity(m.entry, -1)}
                          >
                            <Minus size={12} />
                          </button>
                          <span
                            className={`${styles.pill} ${styles.pillCrimson} mono-num`}
                            style={{ minWidth: '58px', justifyContent: 'center' }}
                          >
                            ♥ Lv.{m.entry.affinity_level ?? 0}
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ width: '26px', height: '26px', padding: 0 }}
                            aria-label={`Tăng Affinity ${m.name}`}
                            onClick={() => adjustAffinity(m.entry, 1)}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            patchCharacter(m.entry, { ownership_status: 'benched' })
                          }
                        >
                          + Sở hữu
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {/* MODE 2: Individual Case Affinity & Outfits */}
      {mode === 'affinity' && (
        <>
          <div className={styles.tabPills}>
            {(
              [
                ['owned', `Đang sở hữu (${leisureSummary.ownedCount})`],
                ['in_use', 'Đang ra trận'],
                ['ALL', `Tất cả (${mergedCases.length})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`${styles.tabPillBtn} ${affFilter === k ? styles.tabPillActive : ''}`}
                onClick={() => {
                  setAffFilter(k);
                  setShowAllCases(false);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Case</th>
                  <th>Trạng thái</th>
                  <th>Thân mật (Affinity 0–30)</th>
                  <th>Skin / Outfit (+10% All Stats)</th>
                </tr>
              </thead>
              <tbody>
                {visibleCases.map((item) => {
                  const ch = item.entry;
                  const costumes = item.catalog?.costumes || [];
                  const aff = ch.affinity_level ?? 0;
                  return (
                    <tr key={item.id}>
                      <td style={{ minWidth: '175px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <CaseAvatar
                            name={ch.name}
                            rarity={ch.rarity}
                            faction={ch.faction}
                            role={ch.role}
                            unowned={ch.ownership_status === 'unowned'}
                            size="sm"
                          />
                          <div>
                            <div className={styles.tagRow} style={{ gap: '5px' }}>
                              <strong style={{ fontSize: '0.83rem' }}>{ch.name}</strong>
                              <RarityBadge rarity={ch.rarity} />
                            </div>
                            <div className={styles.tagRow} style={{ gap: '4px', marginTop: '2px' }}>
                              <ElementBadge element={ch.element} />
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                {ch.faction}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td style={{ whiteSpace: 'nowrap' }}>
                        {ch.ownership_status === 'in_use' ? (
                          <span className={`${styles.pill} ${styles.pillEmerald}`}>Ra trận</span>
                        ) : ch.ownership_status === 'benched' ? (
                          <span className={`${styles.pill} ${styles.pillSky}`}>Dự bị</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() =>
                              patchCharacter(ch, { ownership_status: 'benched' })
                            }
                          >
                            + Sở hữu
                          </button>
                        )}
                      </td>

                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className={styles.tagRow} style={{ gap: '4px', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ width: '26px', height: '26px', padding: 0 }}
                            onClick={() => adjustAffinity(ch, -1)}
                          >
                            -1
                          </button>
                          <span
                            className={`${styles.pill} ${styles.pillCrimson} mono-num`}
                            style={{ minWidth: '58px', justifyContent: 'center' }}
                          >
                            ♥ Lv.{aff}
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ width: '26px', height: '26px', padding: 0 }}
                            onClick={() => adjustAffinity(ch, 1)}
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ height: '26px', padding: '0 7px', fontSize: '0.7rem' }}
                            onClick={() => adjustAffinity(ch, 5)}
                          >
                            +5
                          </button>
                        </div>
                      </td>

                      <td style={{ minWidth: '190px' }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '7px',
                            fontSize: '0.76rem',
                            color: ch.costume_owned
                              ? 'var(--accent-gold-bright)'
                              : 'var(--text-secondary)',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(ch.costume_owned)}
                            onChange={(e) =>
                              patchCharacter(ch, {
                                costume_owned: e.target.checked,
                                ownership_status:
                                  ch.ownership_status === 'unowned' && e.target.checked
                                    ? 'benched'
                                    : ch.ownership_status,
                              })
                            }
                          />
                          <span>
                            {costumes.length > 0
                              ? costumes.slice(0, 2).join(', ')
                              : 'Chưa ghi nhận skin'}
                          </span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!showAllCases && filteredCases.length > visibleCases.length && (
            <div style={{ textAlign: 'center', marginTop: '4px' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowAllCases(true)}
              >
                Hiện toàn bộ {filteredCases.length} Case (đang hiện {visibleCases.length})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
