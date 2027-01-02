import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Edit2,
  Heart,
  Layers,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  TrendingUp,
  Users,
  Video,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { analyzeCpBottlenecks } from '../utils/cpScoring';
import {
  evaluateLeisureGroups,
  mergeCatalogWithRoster,
  shortRarityLabel,
  upsertRosterCharacter,
  type MergedCaseItem,
} from '../utils/catalogHelpers';
import {
  CaseAvatar,
  ElementBadge,
  FactionBadge,
  StarBar,
} from '../components/GameBadges';
import { LeisureCenterView } from '../components/LeisureCenterView';
import { Modal } from '../components/Modal';
import { SampleDataTag, VerifiedBadge } from '../components/StatusBadge';
import { VibrationArmsView } from '../components/VibrationArmsView';
import { VideoAuditStudio } from '../components/VideoAuditStudio';
import type {
  CaseElement,
  CaseRarity,
  CaseRole,
  CatalogCaseEntry,
  CharacterEntry,
  GlobalFaction,
  OwnershipStatus,
  VibrationArmTier,
} from '../types/schemas';
import styles from './PageCommon.module.css';

export type RosterSubView = 'cases' | 'arms' | 'leisure' | 'subsystems' | 'video';

const FACTIONS: GlobalFaction[] = [
  'Bifrost Industries',
  'Augustine Empire',
  'Nebu Alliance',
  'Eastrise',
  'Special / Other',
];

const RARITIES: CaseRarity[] = [
  'MR / Witch',
  'Anniversary Edition UR',
  'UR',
  'SSR',
  'SR',
  'R',
];

const ELEMENTS: CaseElement[] = ['Fire', 'Thunder', 'Wind', 'Water', 'Earth'];

const ROLES: CaseRole[] = [
  'DPS Chủ lực',
  'Sát thương đốt / DoT',
  'Đỡ đòn / Tank',
  'Hỗ trợ / Hồi nộ',
  'Khống chế / Debuff',
  'Hồi phục / Khiên',
];

const INITIAL_CASE_LIMIT = 48;

function createEmptyCharacter(defaultLevel = 68): CharacterEntry {
  return {
    id: `case-${Date.now()}`,
    name: '',
    faction: 'Bifrost Industries',
    role: 'DPS Chủ lực',
    rarity: 'UR',
    stars: 0,
    level: defaultLevel,
    augment_tier: 5,
    ownership_status: 'in_use',
    vibration_arm_name: '',
    vibration_arm_owned: false,
    vibration_arm_stars: 0,
    vibration_arm_tier: 'none',
    vibration_arm_modified: false,
    affinity_level: 0,
    costume_owned: false,
    mr_soul_level: 0,
    gear_summary: 'Bộ SSR +40',
    skill_tags: ['Active Skill', 'Pneuma Skill'],
    skill_notes: '',
    is_sample: false,
  };
}

export function RosterAuditPage({
  activeSubView,
  onChangeSubView,
}: {
  activeSubView?: RosterSubView;
  onChangeSubView?: (view: RosterSubView) => void;
}) {
  const { data, catalog, updateFile } = useHubData();
  const [internalSubView, setInternalSubView] =
    useState<RosterSubView>('cases');
  const subView = activeSubView ?? internalSubView;
  const setSubView = onChangeSubView ?? setInternalSubView;

  const [search, setSearch] = useState('');
  const [factionFilter, setFactionFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [rarityFilter, setRarityFilter] = useState<string>('ALL');
  const [elementFilter, setElementFilter] = useState<string>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [showAllCases, setShowAllCases] = useState(false);
  const [editingChar, setEditingChar] = useState<CharacterEntry | null>(null);

  const account = data?.account ?? null;
  const roster = data?.roster ?? null;

  const priorities = useMemo(() => {
    if (!account || !roster) return [];
    return analyzeCpBottlenecks(account, roster, catalog);
  }, [account, roster, catalog]);

  const mergedCases = useMemo(() => {
    if (!roster) return [];
    return mergeCatalogWithRoster(
      roster.characters,
      catalog,
      account?.player_level ?? 60
    );
  }, [roster, catalog, account?.player_level]);

  const orgNameById = useMemo(() => {
    const map = new Map<string, string>();
    if (!catalog) return map;
    for (const g of catalog.leisure_groups) {
      map.set(g.id, g.name);
    }
    return map;
  }, [catalog]);

  const leisureStats = useMemo(
    () => evaluateLeisureGroups(catalog, roster?.characters ?? []),
    [catalog, roster?.characters]
  );

  const ownedArmsCount = useMemo(
    () => mergedCases.filter((m) => m.entry.vibration_arm_owned).length,
    [mergedCases]
  );

  const hasSampleCharacters = useMemo(
    () => Boolean(roster?.characters.some((c) => c.is_sample)),
    [roster]
  );

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedCases.filter((item) => {
      const c = item.entry;
      if (q) {
        const orgNames = (item.catalog?.leisure_group_ids || [])
          .map((gid) => orgNameById.get(gid) || '')
          .join(' ');
        const hay = `${c.name} ${c.skill_notes} ${c.vibration_arm_name} ${item.catalog?.exclusive_arm.name || ''} ${orgNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (factionFilter !== 'ALL' && c.faction !== factionFilter) return false;
      if (roleFilter !== 'ALL' && c.role !== roleFilter) return false;
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (elementFilter !== 'ALL' && c.element !== elementFilter) return false;
      if (ownerFilter === 'owned') {
        if (c.ownership_status === 'unowned') return false;
      } else if (ownerFilter !== 'ALL' && c.ownership_status !== ownerFilter) {
        return false;
      }
      return true;
    });
  }, [
    mergedCases,
    search,
    factionFilter,
    roleFilter,
    rarityFilter,
    elementFilter,
    ownerFilter,
    orgNameById,
  ]);

  const catalogForEditing = useMemo<CatalogCaseEntry | undefined>(() => {
    if (!editingChar || !catalog) return undefined;
    const key = editingChar.name.trim().toLowerCase();
    return catalog.cases.find(
      (x) => x.id === editingChar.id || x.name.trim().toLowerCase() === key
    );
  }, [editingChar, catalog]);

  const avgCompletion = useMemo(() => {
    if (!roster || roster.subsystems.length === 0) return 0;
    return Math.round(
      roster.subsystems.reduce((sum, s) => sum + s.completion_percent, 0) /
        roster.subsystems.length
    );
  }, [roster]);

  if (!data || !account || !roster) return null;

  const visibleCases =
    !showAllCases && filteredCases.length > 60
      ? filteredCases.slice(0, INITIAL_CASE_LIMIT)
      : filteredCases;

  const handleSaveCharacter = () => {
    if (!editingChar || !editingChar.name.trim()) return;
    const cleaned: CharacterEntry = {
      ...editingChar,
      name: editingChar.name.trim(),
      vibration_arm_stars: editingChar.vibration_arm_owned
        ? editingChar.vibration_arm_stars
        : 0,
      vibration_arm_tier: editingChar.vibration_arm_owned
        ? (editingChar.vibration_arm_tier && editingChar.vibration_arm_tier !== 'none'
            ? editingChar.vibration_arm_tier
            : 'exclusive')
        : 'none',
      vibration_arm_modified: editingChar.vibration_arm_owned
        ? Boolean(editingChar.vibration_arm_modified)
        : false,
      is_sample: false,
    };
    updateFile('roster', (prev) => ({
      ...prev,
      data_origin: 'user_confirmed',
      characters: upsertRosterCharacter(prev.characters, cleaned),
    }));
    setEditingChar(null);
  };

  const handleQuickOwnership = (item: MergedCaseItem, nextStatus: OwnershipStatus) => {
    const ch = item.entry;
    if (
      nextStatus === 'unowned' &&
      !ch.vibration_arm_owned &&
      ch.stars === 0 &&
      (ch.affinity_level ?? 0) === 0 &&
      !ch.costume_owned &&
      item.inRoster &&
      item.catalog
    ) {
      updateFile('roster', (prev) => ({
        ...prev,
        data_origin: 'user_confirmed',
        characters: prev.characters.filter((c) => c.id !== ch.id),
      }));
      return;
    }

    const updated: CharacterEntry = {
      ...ch,
      ownership_status: nextStatus,
      level:
        nextStatus !== 'unowned' && ch.level <= 1
          ? (account.player_level ?? 60)
          : ch.level,
      is_sample: false,
    };

    updateFile('roster', (prev) => ({
      ...prev,
      data_origin: 'user_confirmed',
      characters: upsertRosterCharacter(prev.characters, updated),
    }));
  };

  const handleQuickArmToggle = (item: MergedCaseItem) => {
    const ch = item.entry;
    const exclusiveName = item.catalog?.exclusive_arm.name || ch.vibration_arm_name;
    const nextOwned = !ch.vibration_arm_owned;
    const updated: CharacterEntry = {
      ...ch,
      vibration_arm_name: exclusiveName,
      vibration_arm_owned: nextOwned,
      vibration_arm_tier: nextOwned ? 'exclusive' : 'none',
      vibration_arm_stars: nextOwned ? ch.vibration_arm_stars : 0,
      vibration_arm_modified: nextOwned ? Boolean(ch.vibration_arm_modified) : false,
      is_sample: false,
    };

    updateFile('roster', (prev) => ({
      ...prev,
      data_origin: 'user_confirmed',
      characters: upsertRosterCharacter(prev.characters, updated),
    }));
  };

  const handleDeleteCharacter = (ch: CharacterEntry) => {
    const ok = window.confirm(
      `Đưa Case "${ch.name}" ra khỏi danh sách đã lưu cục bộ?`
    );
    if (!ok) return;
    updateFile('roster', (prev) => ({
      ...prev,
      characters: prev.characters.filter((c) => c.id !== ch.id),
    }));
  };

  const handleClearSampleCharacters = () => {
    const ok = window.confirm(
      'Xóa toàn bộ tướng [Mẫu] để bạn tự chọn lại đúng dàn tướng & Trấn thật từ 177 Case Global?'
    );
    if (!ok) return;
    updateFile('roster', (prev) => ({
      ...prev,
      data_origin: 'user_confirmed',
      characters: prev.characters.filter((c) => !c.is_sample),
    }));
  };

  const handleSelectCatalogPreset = (catalogId: string) => {
    if (!catalog || !editingChar) return;
    const picked = catalog.cases.find((x) => x.id === catalogId);
    if (!picked) return;
    setEditingChar({
      ...editingChar,
      id: picked.id,
      name: picked.name,
      rarity: picked.rarity,
      element: picked.element,
      faction: picked.faction,
      role: picked.role,
      vibration_arm_name: picked.exclusive_arm.name,
      skill_tags: [picked.class_en, picked.combat_tag].filter(Boolean),
      skill_notes: picked.exclusive_arm.skill_name
        ? `Trấn: ${picked.exclusive_arm.name} (${picked.exclusive_arm.skill_name})`
        : editingChar.skill_notes,
    });
  };

  const handleResetFilters = () => {
    setSearch('');
    setFactionFilter('ALL');
    setRoleFilter('ALL');
    setRarityFilter('ALL');
    setElementFilter('ALL');
    setOwnerFilter('ALL');
    setShowAllCases(false);
  };

  const handleSubsystemPercent = (subId: string, pct: number, tier?: string) => {
    updateFile('roster', (prev) => ({
      ...prev,
      subsystems: prev.subsystems.map((s) =>
        s.id === subId
          ? {
              ...s,
              completion_percent: Math.max(0, Math.min(100, pct)),
              current_tier: tier !== undefined ? tier : s.current_tier,
            }
          : s
      ),
    }));
  };

  return (
    <div className={styles.pageStack}>
      {/* Global Exclusive Arms datalist for custom arm selection */}
      {catalog && (
        <datalist id="all-exclusive-arms">
          {catalog.cases.map((c) => (
            <option key={c.id} value={c.exclusive_arm.name}>
              {c.name} ({shortRarityLabel(c.rarity)})
            </option>
          ))}
        </datalist>
      )}

      {/* Compact Header */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            Kho {catalog?.total_cases ?? roster.characters.length} Tướng, Vibration Arms & Leisure Center
          </h1>
          <p className={styles.pageSubtitle}>
            Chọn trực tiếp toàn bộ dàn Case Global (MR/UR/SSR/SR/R), Trấn phái, Thân mật Bio-Chip và kiểm toán CP.
          </p>
        </div>

        <div className={styles.tagRow}>
          {hasSampleCharacters && (
            <button
              type="button"
              id="btn-clear-sample-cases"
              className="btn btn-sm btn-ghost"
              onClick={handleClearSampleCharacters}
            >
              <Trash2 size={13} />
              Xóa tướng mẫu
            </button>
          )}
          <button
            type="button"
            id="btn-add-new-character"
            className="btn btn-sm btn-primary"
            onClick={() =>
              setEditingChar(createEmptyCharacter(account.player_level ?? 68))
            }
          >
            <Plus size={14} />
            Thêm / Chọn Case
          </button>
        </div>
      </div>

      {/* Segmented Sub-Tabs */}
      <div className={styles.rowTop}>
        <div className={styles.segmentedBar} role="tablist" aria-label="Mục Kho tướng">
          <button
            type="button"
            id="tab-roster-cases"
            role="tab"
            aria-selected={subView === 'cases'}
            className={`${styles.segmentBtn} ${subView === 'cases' ? styles.segmentBtnActive : ''}`}
            onClick={() => setSubView('cases')}
          >
            <Users size={14} />
            Dàn Tướng
            <span className={styles.segmentCount}>
              {leisureStats.ownedCount}/{catalog?.total_cases ?? roster.characters.length}
            </span>
          </button>

          <button
            type="button"
            id="tab-roster-arms"
            role="tab"
            aria-selected={subView === 'arms'}
            className={`${styles.segmentBtn} ${subView === 'arms' ? styles.segmentBtnActive : ''}`}
            onClick={() => setSubView('arms')}
          >
            <Shield size={14} />
            Vibration Arms
            <span className={styles.segmentCount}>
              {ownedArmsCount}/{catalog?.total_cases ?? roster.characters.length}
            </span>
          </button>

          <button
            type="button"
            id="tab-roster-leisure"
            role="tab"
            aria-selected={subView === 'leisure'}
            className={`${styles.segmentBtn} ${subView === 'leisure' ? styles.segmentBtnActive : ''}`}
            onClick={() => setSubView('leisure')}
          >
            <Heart size={14} />
            Leisure Center
            <span className={styles.segmentCount}>
              {leisureStats.activatedCount} Bio-Chip
            </span>
          </button>

          <button
            type="button"
            id="tab-roster-subsystems"
            role="tab"
            aria-selected={subView === 'subsystems'}
            className={`${styles.segmentBtn} ${subView === 'subsystems' ? styles.segmentBtnActive : ''}`}
            onClick={() => setSubView('subsystems')}
          >
            <Layers size={14} />
            Kiểm toán 9 Hệ CP
            <span className={styles.segmentCount}>{avgCompletion}%</span>
          </button>

          <button
            type="button"
            id="tab-roster-video"
            role="tab"
            aria-selected={subView === 'video'}
            className={`${styles.segmentBtn} ${subView === 'video' ? styles.segmentBtnActive : ''}`}
            onClick={() => setSubView('video')}
          >
            <Video size={14} />
            Quét Video AI
          </button>
        </div>
      </div>

      {/* SUB-VIEW 1: Complete 177-Case Encyclopedia & Quick Ownership Picker */}
      {subView === 'cases' && (
        <>
          <div className={styles.filterBar} style={{ marginBottom: 0 }}>
            <input
              id="input-filter-char-search"
              type="text"
              className="input-field"
              placeholder="Tìm tên Case, Trấn, tổ chức..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              id="select-filter-owner"
              className="select-field"
              value={ownerFilter}
              onChange={(e) => {
                setOwnerFilter(e.target.value);
                setShowAllCases(false);
              }}
            >
              <option value="ALL">
                Mọi trạng thái ({mergedCases.length})
              </option>
              <option value="owned">
                Đang sở hữu ({leisureStats.ownedCount})
              </option>
              <option value="in_use">Đang ra trận</option>
              <option value="benched">Dự bị trong kho</option>
              <option value="unowned">Chưa sở hữu</option>
            </select>
            <select
              id="select-filter-rarity"
              className="select-field"
              value={rarityFilter}
              onChange={(e) => {
                setRarityFilter(e.target.value);
                setShowAllCases(false);
              }}
            >
              <option value="ALL">Mọi độ hiếm</option>
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              id="select-filter-element"
              className="select-field"
              value={elementFilter}
              onChange={(e) => setElementFilter(e.target.value)}
            >
              <option value="ALL">Mọi Nguyên tố (MR)</option>
              {ELEMENTS.map((el) => (
                <option key={el} value={el}>
                  {el}
                </option>
              ))}
            </select>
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
            <select
              className="select-field"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="ALL">Tất cả Vai trò</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {visibleCases.length === 0 ? (
            <div
              className="surface-card"
              style={{ textAlign: 'center', padding: '28px' }}
            >
              <p
                style={{
                  fontSize: '0.84rem',
                  color: 'var(--text-secondary)',
                  marginBottom: '10px',
                }}
              >
                Không có Case nào khớp với bộ lọc.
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
            <div className={styles.caseGrid}>
              {visibleCases.map((item) => {
                const ch = item.entry;
                const armName =
                  ch.vibration_arm_name ||
                  item.catalog?.exclusive_arm.name ||
                  'Chưa rõ trấn';
                const tierBadge = item.catalog?.tier;
                const aff = ch.affinity_level ?? 0;

                return (
                  <article key={item.id} className={styles.caseCard}>
                    <div className={styles.caseCardHeader}>
                      <CaseAvatar
                        name={ch.name}
                        rarity={ch.rarity}
                        faction={ch.faction}
                        role={ch.role}
                        unowned={ch.ownership_status === 'unowned'}
                        size="lg"
                      />
                      <div className={styles.caseCardInfo}>
                        <div className={styles.rowTop}>
                          <div className={styles.caseNameRow}>
                            <span className={styles.caseName}>{ch.name}</span>
                            <SampleDataTag isSample={ch.is_sample} />
                            {tierBadge && (tierBadge === 'S' || tierBadge === 'New') && (
                              <span
                                className={`${styles.pill} ${
                                  tierBadge === 'New' ? styles.pillSky : styles.pillAmber
                                }`}
                                style={{ padding: '1px 5px', fontSize: '0.64rem' }}
                              >
                                {tierBadge === 'New' ? 'NEW' : `Tier ${tierBadge}`}
                              </span>
                            )}
                          </div>
                          {item.catalog?.collab_tag && (
                            <span className={styles.pill} style={{ fontSize: '0.63rem' }}>
                              Collab
                            </span>
                          )}
                        </div>
                        <div
                          className={styles.tagRow}
                          style={{ marginTop: '4px', gap: '5px' }}
                        >
                          <StarBar stars={ch.stars} />
                          <ElementBadge element={ch.element} />
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {ch.role} · ♥ Lv.{aff}
                          {ch.costume_owned ? ' · Skin +10%' : ''}
                        </div>
                      </div>
                    </div>

                    <div className={styles.caseStatsStrip}>
                      <div className={styles.caseStatCell}>
                        <span className={styles.caseStatLabel}>Cấp / Đột biến</span>
                        <span className={`${styles.caseStatVal} mono-num`}>
                          Lv.{ch.level} · +{ch.augment_tier}
                        </span>
                      </div>
                      <div className={styles.caseStatCell}>
                        <span className={styles.caseStatLabel}>Vibration Arm</span>
                        <span
                          className={styles.caseStatVal}
                          style={{
                            color: ch.vibration_arm_owned
                              ? ch.vibration_arm_tier === 'prototype'
                                ? 'var(--accent-sky)'
                                : 'var(--accent-emerald-bright)'
                              : '#ff9498',
                          }}
                          title={armName}
                        >
                          {ch.vibration_arm_owned
                            ? ch.vibration_arm_tier === 'prototype'
                              ? `Proto ${ch.vibration_arm_stars}★`
                              : `${ch.vibration_arm_stars}★ Trấn`
                            : 'Chưa mở'}
                        </span>
                      </div>
                      <div className={styles.caseStatCell}>
                        <span className={styles.caseStatLabel}>Phe</span>
                        <FactionBadge faction={ch.faction} />
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-secondary)',
                        flex: 1,
                      }}
                    >
                      <strong style={{ color: 'var(--text-primary)' }}>
                        Trấn:
                      </strong>{' '}
                      {armName}
                      {ch.ownership_status !== 'unowned' && ch.gear_summary && (
                        <div style={{ marginTop: '2px', color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                          Gear: {ch.gear_summary}
                        </div>
                      )}
                    </div>

                    {/* Quick 1-Tap Ownership + Arm Toggle + Edit */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        paddingTop: '8px',
                        borderTop: '1px solid var(--border-subtle)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div className={styles.segmentedBar} style={{ padding: '2px' }}>
                        {(
                          [
                            ['unowned', 'Chưa'],
                            ['benched', 'Dự bị'],
                            ['in_use', 'Ra trận'],
                          ] as const
                        ).map(([statusKey, lbl]) => (
                          <button
                            key={statusKey}
                            type="button"
                            className={`${styles.segmentBtn} ${
                              ch.ownership_status === statusKey ? styles.segmentBtnActive : ''
                            }`}
                            style={{ height: '24px', padding: '0 7px', fontSize: '0.69rem' }}
                            onClick={() => handleQuickOwnership(item, statusKey)}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>

                      <div className={styles.tagRow} style={{ gap: '4px' }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            ch.vibration_arm_owned ? 'btn-amber' : 'btn-ghost'
                          }`}
                          style={{ height: '26px', padding: '0 7px', fontSize: '0.7rem' }}
                          title={`Bật/tắt Trấn ${armName}`}
                          onClick={() => handleQuickArmToggle(item)}
                        >
                          {ch.vibration_arm_owned ? 'Trấn ✓' : 'Trấn'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          style={{ height: '26px', padding: '0 7px' }}
                          onClick={() => setEditingChar(ch)}
                          aria-label={`Sửa ${ch.name}`}
                        >
                          <Edit2 size={12} />
                        </button>
                        {item.inRoster && (
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ height: '26px', padding: '0 6px' }}
                            onClick={() => handleDeleteCharacter(ch)}
                            aria-label={`Xóa ${ch.name}`}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!showAllCases && filteredCases.length > visibleCases.length && (
            <div style={{ textAlign: 'center', marginTop: '4px' }}>
              <button
                type="button"
                id="btn-show-all-cases"
                className="btn btn-ghost"
                onClick={() => setShowAllCases(true)}
              >
                Hiện toàn bộ {filteredCases.length} Case (đang hiện {visibleCases.length})
              </button>
            </div>
          )}
        </>
      )}

      {/* SUB-VIEW 2: All 177 Exclusive Vibration Arms Selector */}
      {subView === 'arms' && (
        <VibrationArmsView
          roster={roster}
          catalog={catalog}
          defaultLevel={account.player_level ?? 60}
          onUpdateRoster={(fn) => updateFile('roster', fn)}
        />
      )}

      {/* SUB-VIEW 3: Interactive Leisure Center (Organizational Chart + Affinity) */}
      {subView === 'leisure' && (
        <LeisureCenterView
          roster={roster}
          catalog={catalog}
          defaultLevel={account.player_level ?? 60}
          onUpdateRoster={(fn) => updateFile('roster', fn)}
        />
      )}

      {/* SUB-VIEW 4: Ranked CP Priorities & 9 Subsystems Matrix */}
      {subView === 'subsystems' && (
        <div className={styles.twoCol}>
          <section className="surface-card">
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <TrendingUp size={16} color="var(--accent-crimson)" />
                Bảng Xếp hạng Ưu tiên Nâng cấp
              </h2>
            </div>

            <div className={styles.dividedList}>
              {priorities.map((rec, index) => (
                <div key={rec.id} className={styles.listRow}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className={styles.rowTop} style={{ marginBottom: '3px' }}>
                      <strong style={{ fontSize: '0.85rem' }}>
                        {rec.is_warning ? (
                          <>
                            <AlertOctagon
                              size={14}
                              style={{
                                verticalAlign: 'text-bottom',
                                marginRight: '5px',
                                color: 'var(--accent-amber)',
                              }}
                            />
                            {rec.title}
                          </>
                        ) : (
                          `#${index + 1}. ${rec.title}`
                        )}
                      </strong>
                      <span
                        className={`${styles.pill} ${
                          rec.is_warning
                            ? styles.pillAmber
                            : rec.priority_score >= 85
                              ? styles.pillCrimson
                              : styles.pillSky
                        } mono-num`}
                      >
                        {rec.urgency_label} · {rec.priority_score}đ
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: '0.79rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {rec.reason}
                    </p>
                    <div
                      style={{
                        fontSize: '0.77rem',
                        color: rec.is_warning
                          ? 'var(--accent-gold-bright)'
                          : 'var(--accent-emerald-bright)',
                        marginTop: '3px',
                      }}
                    >
                      → {rec.action_step}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface-card">
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                9 Hệ thống Tăng CP Bản Global
              </h2>
              <span className={`${styles.pill} mono-num`}>
                TB: {avgCompletion}%
              </span>
            </div>

            <div className={styles.dividedList}>
              {roster.subsystems.map((sub) => (
                <div key={sub.id} className={styles.listRow}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className={styles.rowTop} style={{ marginBottom: '4px' }}>
                      <strong style={{ fontSize: '0.84rem' }}>
                        {sub.vn_label}
                      </strong>
                      <div className={styles.tagRow}>
                        <span className={`${styles.pill} ${styles.pillAmber} mono-num`}>
                          Trọng số {sub.cp_efficiency_weight}/10
                        </span>
                        <VerifiedBadge status={sub.verified_status} />
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        margin: '6px 0',
                      }}
                    >
                      <input
                        type="range"
                        min={0}
                        max={100}
                        aria-label={`Tiến độ ${sub.vn_label}`}
                        value={sub.completion_percent}
                        onChange={(e) =>
                          handleSubsystemPercent(sub.id, Number(e.target.value))
                        }
                        style={{ flex: 1 }}
                      />
                      <span
                        className="mono-num"
                        style={{
                          fontSize: '0.79rem',
                          fontWeight: 700,
                          width: '36px',
                          textAlign: 'right',
                        }}
                      >
                        {sub.completion_percent}%
                      </span>
                    </div>

                    <input
                      type="text"
                      className="input-field"
                      style={{ height: '30px', fontSize: '0.78rem' }}
                      value={sub.current_tier}
                      onChange={(e) =>
                        handleSubsystemPercent(
                          sub.id,
                          sub.completion_percent,
                          e.target.value
                        )
                      }
                    />

                    {sub.spending_roi_warning && (
                      <div
                        className={styles.warningBox}
                        style={{ marginTop: '6px', fontSize: '0.76rem' }}
                      >
                        {sub.spending_roi_warning}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SUB-VIEW 5: Dedicated Video Audit Studio */}
      {subView === 'video' && <VideoAuditStudio />}

      {/* Modal: Add / Edit Character with Full 177-Case & Vibration Arm Picker */}
      <Modal
        open={Boolean(editingChar)}
        title={
          editingChar?.name
            ? `Chi tiết Case: ${editingChar.name}`
            : 'Thêm / Chọn Case từ 177 Tướng Global'
        }
        onClose={() => setEditingChar(null)}
        wide
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setEditingChar(null)}
            >
              Hủy
            </button>
            <button
              type="button"
              id="btn-save-character"
              className="btn btn-primary"
              onClick={handleSaveCharacter}
            >
              Lưu Case
            </button>
          </>
        }
      >
        {editingChar && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {catalog && (
              <label className={styles.fieldLabel}>
                <span>Chọn nhanh từ 177 Case Chuẩn Global (Tự điền Phe, Hệ, Trấn)</span>
                <select
                  id="select-catalog-case-preset"
                  className="select-field"
                  value={catalogForEditing?.id || ''}
                  onChange={(e) => handleSelectCatalogPreset(e.target.value)}
                >
                  <option value="">-- Chọn nhân vật --</option>
                  {(['MR / Witch', 'UR', 'SSR', 'SR', 'R'] as CaseRarity[]).map((rar) => (
                    <optgroup key={rar} label={`${rar} (${catalog.cases.filter((c) => c.rarity === rar).length})`}>
                      {catalog.cases
                        .filter((c) => c.rarity === rar)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.element ? ` [${c.element}]` : ''} — Trấn: {c.exclusive_arm.name}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}

            <div className={styles.formGrid}>
              <label className={styles.fieldLabel}>
                <span>Tên Case *</span>
                <input
                  id="input-char-name"
                  type="text"
                  className="input-field"
                  placeholder="VD: Anna, Nüba, Morai..."
                  value={editingChar.name}
                  onChange={(e) =>
                    setEditingChar({ ...editingChar, name: e.target.value })
                  }
                />
              </label>

              <label className={styles.fieldLabel}>
                <span>Phe (Faction Global)</span>
                <select
                  className="select-field"
                  value={editingChar.faction}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      faction: e.target.value as GlobalFaction,
                    })
                  }
                >
                  {FACTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.fieldLabel}>
                <span>Độ hiếm</span>
                <select
                  className="select-field"
                  value={editingChar.rarity}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      rarity: e.target.value as CaseRarity,
                    })
                  }
                >
                  {RARITIES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.fieldLabel}>
                <span>Nguyên tố (MR)</span>
                <select
                  className="select-field"
                  value={editingChar.element || ''}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      element: e.target.value
                        ? (e.target.value as CaseElement)
                        : undefined,
                    })
                  }
                >
                  <option value="">Không có (UR/SSR/SR/R)</option>
                  {ELEMENTS.map((el) => (
                    <option key={el} value={el}>
                      {el}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.fieldLabel}>
                <span>Vai trò</span>
                <select
                  className="select-field"
                  value={editingChar.role}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      role: e.target.value as CaseRole,
                    })
                  }
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.fieldLabel}>
                <span>Trạng thái sở hữu</span>
                <select
                  className="select-field"
                  value={editingChar.ownership_status}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      ownership_status: e.target.value as OwnershipStatus,
                    })
                  }
                >
                  <option value="in_use">Đang dùng (Ra trận)</option>
                  <option value="benched">Dự bị (Trong kho)</option>
                  <option value="unowned">Chưa có (Mục tiêu pull)</option>
                </select>
              </label>

              <label className={styles.fieldLabel}>
                <span>Số sao Đột phá (0–7★)</span>
                <input
                  type="number"
                  min={0}
                  max={7}
                  className="input-field mono-num"
                  value={editingChar.stars}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      stars: Math.max(0, Math.min(7, Number(e.target.value) || 0)),
                    })
                  }
                />
              </label>

              <label className={styles.fieldLabel}>
                <span>Cấp độ (Level)</span>
                <input
                  type="number"
                  min={1}
                  className="input-field mono-num"
                  value={editingChar.level}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      level: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                />
              </label>

              <label className={styles.fieldLabel}>
                <span>Bậc Augment (Đột biến)</span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  className="input-field mono-num"
                  value={editingChar.augment_tier}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      augment_tier: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </label>

              <label className={styles.fieldLabel}>
                <span>Loại Vibration Arm</span>
                <select
                  id="select-modal-arm-tier"
                  className="select-field"
                  value={
                    editingChar.vibration_arm_owned
                      ? (editingChar.vibration_arm_tier ?? 'exclusive')
                      : 'none'
                  }
                  onChange={(e) => {
                    const tier = e.target.value as VibrationArmTier;
                    const exclName = catalogForEditing?.exclusive_arm.name || editingChar.vibration_arm_name;
                    const protoName = catalogForEditing?.exclusive_arm.prototype_name;
                    setEditingChar({
                      ...editingChar,
                      vibration_arm_tier: tier,
                      vibration_arm_owned: tier !== 'none',
                      vibration_arm_name:
                        tier === 'prototype' && protoName
                          ? protoName
                          : tier === 'exclusive'
                            ? exclName
                            : editingChar.vibration_arm_name,
                      vibration_arm_stars: tier === 'none' ? 0 : editingChar.vibration_arm_stars,
                    });
                  }}
                >
                  <option value="none">Chưa trang bị</option>
                  {catalogForEditing?.exclusive_arm.prototype_name && (
                    <option value="prototype">
                      Prototype SR ({catalogForEditing.exclusive_arm.prototype_name})
                    </option>
                  )}
                  <option value="exclusive">
                    Trấn Độc quyền ({catalogForEditing?.exclusive_arm.name || editingChar.vibration_arm_name || 'Chuẩn'})
                  </option>
                  <option value="custom">Lắp Trấn khác (Custom)</option>
                </select>
              </label>

              <label className={styles.fieldLabel}>
                <span>Tên Vibration Arm</span>
                <input
                  type="text"
                  list="all-exclusive-arms"
                  className="input-field"
                  placeholder="Chọn hoặc nhập tên Vibration Arm..."
                  value={editingChar.vibration_arm_name}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      vibration_arm_name: e.target.value,
                    })
                  }
                />
              </label>

              <label className={styles.fieldLabel}>
                <span>Sao Vibration Arm (0–7★)</span>
                <input
                  type="number"
                  min={0}
                  max={7}
                  disabled={!editingChar.vibration_arm_owned}
                  className="input-field mono-num"
                  value={editingChar.vibration_arm_stars}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      vibration_arm_stars: Math.max(
                        0,
                        Math.min(7, Number(e.target.value) || 0)
                      ),
                    })
                  }
                />
              </label>

              <label className={styles.fieldLabel}>
                <span>Leisure Center Affinity (Lv.0–30)</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  className="input-field mono-num"
                  value={editingChar.affinity_level ?? 0}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      affinity_level: Math.max(
                        0,
                        Math.min(30, Number(e.target.value) || 0)
                      ),
                    })
                  }
                />
              </label>

              {editingChar.rarity === 'MR / Witch' && (
                <label className={styles.fieldLabel}>
                  <span>MR Soul Level (0–7)</span>
                  <input
                    type="number"
                    min={0}
                    max={7}
                    className="input-field mono-num"
                    value={editingChar.mr_soul_level ?? 0}
                    onChange={(e) =>
                      setEditingChar({
                        ...editingChar,
                        mr_soul_level: Math.max(
                          0,
                          Math.min(7, Number(e.target.value) || 0)
                        ),
                      })
                    }
                  />
                </label>
              )}

              <label className={styles.fieldLabel}>
                <span>Tóm tắt Trang bị / Gear</span>
                <input
                  type="text"
                  className="input-field"
                  value={editingChar.gear_summary}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      gear_summary: e.target.value,
                    })
                  }
                />
              </label>

              <label className={styles.fieldLabel}>
                <span>Ghi chú Kỹ năng</span>
                <input
                  type="text"
                  className="input-field"
                  value={editingChar.skill_notes}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      skill_notes: e.target.value,
                    })
                  }
                />
              </label>
            </div>

            <div className={styles.tagRow}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(editingChar.costume_owned)}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      costume_owned: e.target.checked,
                    })
                  }
                />
                Đã có Trang phục / Skin (+10% All Stats)
                {catalogForEditing && catalogForEditing.costumes.length > 0 && (
                  <span style={{ color: 'var(--text-muted)' }}>
                    ({catalogForEditing.costumes.join(', ')})
                  </span>
                )}
              </label>

              {editingChar.vibration_arm_owned && (
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.8rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(editingChar.vibration_arm_modified)}
                    onChange={(e) =>
                      setEditingChar({
                        ...editingChar,
                        vibration_arm_modified: e.target.checked,
                      })
                    }
                  />
                  Trấn đã Cải tạo (Modification)
                </label>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
