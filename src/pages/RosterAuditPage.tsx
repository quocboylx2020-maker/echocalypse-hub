import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Edit2,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
  Users,
  Video,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { analyzeCpBottlenecks } from '../utils/cpScoring';
import {
  CaseAvatar,
  FactionBadge,
  StarBar,
} from '../components/GameBadges';
import { Modal } from '../components/Modal';
import { SampleDataTag, VerifiedBadge } from '../components/StatusBadge';
import { VideoAuditStudio } from '../components/VideoAuditStudio';
import type {
  CaseRarity,
  CaseRole,
  CharacterEntry,
  GlobalFaction,
  OwnershipStatus,
} from '../types/schemas';
import styles from './PageCommon.module.css';

export type RosterSubView = 'cases' | 'subsystems' | 'video';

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
];

const ROLES: CaseRole[] = [
  'DPS Chủ lực',
  'Sát thương đốt / DoT',
  'Đỡ đòn / Tank',
  'Hỗ trợ / Hồi nộ',
  'Khống chế / Debuff',
  'Hồi phục / Khiên',
];

const OWNERSHIP_LABELS: Record<OwnershipStatus, string> = {
  in_use: 'Ra trận',
  benched: 'Dự bị',
  unowned: 'Chưa có',
};

function createEmptyCharacter(): CharacterEntry {
  return {
    id: `case-${Date.now()}`,
    name: '',
    faction: 'Bifrost Industries',
    role: 'DPS Chủ lực',
    rarity: 'UR',
    stars: 0,
    level: 68,
    augment_tier: 5,
    ownership_status: 'in_use',
    vibration_arm_name: '',
    vibration_arm_owned: false,
    vibration_arm_stars: 0,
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
  const { data, updateFile } = useHubData();
  const [internalSubView, setInternalSubView] =
    useState<RosterSubView>('cases');
  const subView = activeSubView ?? internalSubView;
  const setSubView = onChangeSubView ?? setInternalSubView;
  const [search, setSearch] = useState('');
  const [factionFilter, setFactionFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [rarityFilter, setRarityFilter] = useState<string>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [editingChar, setEditingChar] = useState<CharacterEntry | null>(null);

  const account = data?.account ?? null;
  const roster = data?.roster ?? null;

  const priorities = useMemo(() => {
    if (!account || !roster) return [];
    return analyzeCpBottlenecks(account, roster);
  }, [account, roster]);

  const filteredCharacters = useMemo(() => {
    if (!roster) return [];
    return roster.characters.filter((c) => {
      if (
        search.trim() &&
        !c.name.toLowerCase().includes(search.trim().toLowerCase()) &&
        !c.skill_notes.toLowerCase().includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      if (factionFilter !== 'ALL' && c.faction !== factionFilter) return false;
      if (roleFilter !== 'ALL' && c.role !== roleFilter) return false;
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (ownerFilter !== 'ALL' && c.ownership_status !== ownerFilter)
        return false;
      return true;
    });
  }, [
    roster,
    search,
    factionFilter,
    roleFilter,
    rarityFilter,
    ownerFilter,
  ]);

  const avgCompletion = useMemo(() => {
    if (!roster || roster.subsystems.length === 0) return 0;
    return Math.round(
      roster.subsystems.reduce((sum, s) => sum + s.completion_percent, 0) /
        roster.subsystems.length
    );
  }, [roster]);

  if (!data || !account || !roster) return null;

  const handleSaveCharacter = () => {
    if (!editingChar || !editingChar.name.trim()) return;
    const cleaned: CharacterEntry = {
      ...editingChar,
      name: editingChar.name.trim(),
      vibration_arm_stars: editingChar.vibration_arm_owned
        ? editingChar.vibration_arm_stars
        : 0,
      is_sample: false,
    };
    updateFile('roster', (prev) => {
      const exists = prev.characters.some((x) => x.id === cleaned.id);
      const characters = exists
        ? prev.characters.map((x) => (x.id === cleaned.id ? cleaned : x))
        : [cleaned, ...prev.characters];
      return {
        ...prev,
        data_origin: 'user_confirmed',
        characters,
      };
    });
    setEditingChar(null);
  };

  const handleDeleteCharacter = (ch: CharacterEntry) => {
    const ok = window.confirm(
      `Xóa Case "${ch.name}" khỏi kho nhân vật cục bộ?`
    );
    if (!ok) return;
    updateFile('roster', (prev) => ({
      ...prev,
      characters: prev.characters.filter((c) => c.id !== ch.id),
    }));
  };

  const handleResetFilters = () => {
    setSearch('');
    setFactionFilter('ALL');
    setRoleFilter('ALL');
    setRarityFilter('ALL');
    setOwnerFilter('ALL');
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
      {/* Compact Header + Segmented View Switcher */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Kho tướng & Kiểm toán Lực chiến</h1>
          <p className={styles.pageSubtitle}>
            Quản lý dàn Case Global, chấm điểm 9 hệ thống tăng CP và quét video tài khoản.
          </p>
        </div>

        <button
          type="button"
          id="btn-add-new-character"
          className="btn btn-primary"
          onClick={() => setEditingChar(createEmptyCharacter())}
        >
          <Plus size={15} />
          Thêm Case
        </button>
      </div>

      {/* Prydwen / Fribbels Segmented Sub-Tabs */}
      <div className={styles.rowTop}>
        <div className={styles.segmentedBar} role="tablist">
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
              {roster.characters.length}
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
            Kiểm toán & 9 Hệ CP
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

      {/* SUB-VIEW 1: Visual Character Portrait Card Grid */}
      {subView === 'cases' && (
        <>
          <div className={styles.filterBar} style={{ marginBottom: 0 }}>
            <input
              id="input-filter-char-search"
              type="text"
              className="input-field"
              placeholder="Tìm tên Case, kỹ năng..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select-field"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
            >
              <option value="ALL">Mọi trạng thái</option>
              <option value="in_use">Đang ra trận</option>
              <option value="benched">Dự bị trong kho</option>
              <option value="unowned">Chưa sở hữu</option>
            </select>
            <select
              className="select-field"
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value)}
            >
              <option value="ALL">Mọi độ hiếm</option>
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {r}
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

          {filteredCharacters.length === 0 ? (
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
              {filteredCharacters.map((ch) => (
                <article key={ch.id} className={styles.caseCard}>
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
                        </div>
                        <span
                          className={`${styles.pill} ${
                            ch.ownership_status === 'in_use'
                              ? styles.pillEmerald
                              : ch.ownership_status === 'benched'
                                ? styles.pillSky
                                : styles.pillCrimson
                          }`}
                        >
                          {OWNERSHIP_LABELS[ch.ownership_status]}
                        </span>
                      </div>
                      <div
                        className={styles.tagRow}
                        style={{ marginTop: '4px' }}
                      >
                        <StarBar stars={ch.stars} />
                        <span
                          style={{
                            fontSize: '0.73rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          · {ch.role}
                        </span>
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
                            ? 'var(--accent-emerald-bright)'
                            : '#ff9498',
                        }}
                      >
                        {ch.vibration_arm_owned
                          ? `${ch.vibration_arm_stars}★ Đã mở`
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
                      fontSize: '0.77rem',
                      color: 'var(--text-secondary)',
                      flex: 1,
                    }}
                  >
                    <strong style={{ color: 'var(--text-primary)' }}>
                      Gear:
                    </strong>{' '}
                    {ch.gear_summary}
                    {ch.skill_notes && (
                      <div
                        style={{
                          marginTop: '3px',
                          color: 'var(--text-muted)',
                          fontSize: '0.75rem',
                        }}
                      >
                        {ch.skill_notes}
                      </div>
                    )}
                  </div>

                  <div
                    className={styles.rowTop}
                    style={{
                      paddingTop: '8px',
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.72rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {ch.vibration_arm_name || 'Chưa gắn tên trấn'}
                    </span>
                    <div className={styles.tagRow}>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => setEditingChar(ch)}
                        aria-label={`Sửa ${ch.name}`}
                      >
                        <Edit2 size={12} />
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => handleDeleteCharacter(ch)}
                        aria-label={`Xóa ${ch.name}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* SUB-VIEW 2: Ranked CP Priorities & 9 Subsystems Matrix */}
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

      {/* SUB-VIEW 3: Dedicated Video Audit Studio */}
      {subView === 'video' && <VideoAuditStudio />}

      {/* Modal: Add / Edit Character */}
      <Modal
        open={Boolean(editingChar)}
        title={
          editingChar?.name
            ? `Chỉnh sửa Case: ${editingChar.name}`
            : 'Thêm Case Mới'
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
                    stars: Math.max(
                      0,
                      Math.min(7, Number(e.target.value) || 0)
                    ),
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
              <span>Vibration Arm (Trấn phái)</span>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={editingChar.vibration_arm_owned}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      vibration_arm_owned: e.target.checked,
                    })
                  }
                />
                <input
                  type="text"
                  className="input-field"
                  placeholder="Tên Vibration Arm..."
                  value={editingChar.vibration_arm_name}
                  onChange={(e) =>
                    setEditingChar({
                      ...editingChar,
                      vibration_arm_name: e.target.value,
                    })
                  }
                />
              </div>
            </label>

            <label className={styles.fieldLabel}>
              <span>Sao Vibration Arm (0–5★)</span>
              <input
                type="number"
                min={0}
                max={5}
                disabled={!editingChar.vibration_arm_owned}
                className="input-field mono-num"
                value={editingChar.vibration_arm_stars}
                onChange={(e) =>
                  setEditingChar({
                    ...editingChar,
                    vibration_arm_stars: Math.max(
                      0,
                      Math.min(5, Number(e.target.value) || 0)
                    ),
                  })
                }
              />
            </label>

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
        )}
      </Modal>
    </div>
  );
}
