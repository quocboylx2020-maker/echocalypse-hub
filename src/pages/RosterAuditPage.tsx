import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Edit2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Video,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { analyzeCpBottlenecks } from '../utils/cpScoring';
import { FactionBadge, RarityBadge, StarBar } from '../components/GameBadges';
import { SampleDataTag, VerifiedBadge } from '../components/StatusBadge';
import { VideoAuditStudio } from '../components/VideoAuditStudio';
import type {
  CaseRarity,
  CaseRole,
  CharacterEntry,
  GlobalFaction,
  OwnershipStatus,
} from '../types/schemas';
import type { TabKey } from '../components/navItems';
import styles from './PageCommon.module.css';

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
  in_use: 'Đang dùng',
  benched: 'Dự bị',
  unowned: 'Chưa có',
};

function getDossierClass(rarity: CaseRarity): string {
  if (rarity === 'MR / Witch') return styles.dossierMR;
  if (rarity === 'Anniversary Edition UR' || rarity === 'UR')
    return styles.dossierUR;
  if (rarity === 'SSR') return styles.dossierSSR;
  return styles.dossierSR;
}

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
    gear_summary: 'Bộ trang bị SSR +40',
    skill_tags: ['Active Skill', 'Pneuma Skill'],
    skill_notes: '',
    is_sample: false,
  };
}

export function RosterAuditPage({
  onNavigate,
}: {
  onNavigate: (tab: TabKey) => void;
}) {
  const { data, updateFile } = useHubData();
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

  if (!data || !account || !roster) return null;

  const armoryBg = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}images/armory-banner.jpg`;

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

  const scrollToVideoStudio = () => {
    document
      .getElementById('video-audit-studio')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className={styles.pageStack}>
      {/* Armory & Case Containment Hero Header */}
      <section
        className={styles.heroBanner}
        style={{ backgroundImage: `url(${armoryBg})` }}
      >
        <div className={styles.heroInner}>
          <div>
            <div className={styles.heroEyebrow}>
              CASE CONTAINMENT ARMORY · 9 HỆ THỐNG CP BẢN GLOBAL
            </div>
            <h1 className={styles.heroTitle}>
              Kho Case, Kiểm toán CP & Quét Video Tài khoản
            </h1>
            <p className={styles.heroSubtitle}>
              Quản lý hồ sơ Case (MR/UR/SSR), đánh giá 9 hạng mục tăng lực chiến chuẩn Global và tải video quay acc vào Trạm Kiểm toán để phân tích ưu/nhược điểm.
            </p>
          </div>
          <div className={styles.heroActions}>
            <button
              type="button"
              id="btn-jump-video-studio"
              className="btn btn-amber"
              onClick={scrollToVideoStudio}
            >
              <Video size={15} />
              Trạm Kiểm toán Video
            </button>
            <button
              type="button"
              id="btn-add-new-character"
              className="btn btn-primary"
              onClick={() => setEditingChar(createEmptyCharacter())}
            >
              <Plus size={16} />
              Thêm Case Mới
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('sync')}
            >
              Đồng bộ JSON
            </button>
          </div>
        </div>
      </section>

      {/* Embedded Video Audit Studio (Upload, Inspect, Extract PNGs, parse-video Prompt & JSON Paste) */}
      <VideoAuditStudio />

      {/* Modal / Card Editor for Adding or Editing Character */}
      {editingChar && (
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              {editingChar.name
                ? `Chỉnh sửa Case: ${editingChar.name}`
                : 'Thêm Case Mới'}
            </h2>
          </div>
          <div className={styles.formGrid}>
            <label className={styles.fieldLabel}>
              <span>Tên Case *</span>
              <input
                id="input-char-name"
                type="text"
                className="input-field"
                placeholder="VD: Anna, Morai, Kiki..."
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
              <span>Vibration Arm (Vũ khí riêng)</span>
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
              <span>Ghi chú Kỹ năng / Điểm mạnh</span>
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

          <div
            style={{
              display: 'flex',
              gap: '10px',
              marginTop: '14px',
              justifyContent: 'flex-end',
            }}
          >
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
              Lưu Nhân vật
            </button>
          </div>
        </section>
      )}

      {/* Priority Upgrade Table + Character Roster CRUD */}
      <div className={styles.twoCol}>
        {/* Character Roster CRUD */}
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <ShieldCheck size={18} color="var(--accent-amber)" />
              Danh sách Nhân vật ({filteredCharacters.length}/
              {roster.characters.length})
            </h2>
          </div>

          <div className={styles.filterBar}>
            <input
              id="input-filter-char-search"
              type="text"
              className="input-field"
              placeholder="Tìm tên tướng, ghi chú..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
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
            <select
              className="select-field"
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value)}
            >
              <option value="ALL">Mọi Độ hiếm</option>
              {RARITIES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              className="select-field"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
            >
              <option value="ALL">Mọi Trạng thái</option>
              <option value="in_use">Đang dùng</option>
              <option value="benched">Dự bị</option>
              <option value="unowned">Chưa có</option>
            </select>
          </div>

          <div className={styles.itemList}>
            {filteredCharacters.length === 0 ? (
              <div className={styles.rowCard} style={{ alignItems: 'center', padding: '20px' }}>
                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  Không có Case nào khớp với bộ lọc hiện tại.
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
              filteredCharacters.map((ch) => (
                <div
                  key={ch.id}
                  className={`${styles.rowCard} ${getDossierClass(ch.rarity)}`}
                >
                  <div className={styles.rowTop}>
                    <div className={styles.tagRow}>
                      <strong
                        style={{
                          fontSize: '1.02rem',
                          fontFamily: 'var(--font-display)',
                        }}
                      >
                        {ch.name}
                      </strong>
                      <RarityBadge rarity={ch.rarity} />
                      <StarBar stars={ch.stars} />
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
                      <SampleDataTag isSample={ch.is_sample} />
                    </div>

                    <div className={styles.tagRow}>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => setEditingChar(ch)}
                        aria-label={`Sửa ${ch.name}`}
                      >
                        <Edit2 size={13} />
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => handleDeleteCharacter(ch)}
                        aria-label={`Xóa ${ch.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className={styles.tagRow}>
                    <FactionBadge faction={ch.faction} />
                    <span className={styles.pill}>{ch.role}</span>
                    <span className={`${styles.pill} mono-num`}>
                      Lv.{ch.level} · Aug +{ch.augment_tier}
                    </span>
                    <span
                      className={`${styles.pill} ${
                        ch.vibration_arm_owned
                          ? styles.pillEmerald
                          : styles.pillCrimson
                      }`}
                    >
                      Vibration Arm:{' '}
                      {ch.vibration_arm_owned
                        ? `${ch.vibration_arm_name || 'Đã mở'} (${ch.vibration_arm_stars}★)`
                        : 'Chưa mở'}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Gear: {ch.gear_summary}
                  </div>
                  {ch.skill_notes && (
                    <div style={{ fontSize: '0.81rem', color: 'var(--text-muted)' }}>
                      {ch.skill_notes}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Ranked Priority Upgrade Table */}
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <TrendingUp size={18} color="var(--accent-crimson)" />
              Thứ tự Ưu tiên Nâng cấp (Tối ưu CP / Tài nguyên)
            </h2>
          </div>

          <div className={styles.itemList}>
            {priorities.map((rec, index) => (
              <div
                key={rec.id}
                className={styles.rowCard}
                style={
                  rec.is_warning
                    ? {
                        borderColor: 'rgba(226, 164, 59, 0.35)',
                        background: 'rgba(226, 164, 59, 0.06)',
                      }
                    : undefined
                }
              >
                <div className={styles.rowTop}>
                  <strong>
                    {rec.is_warning ? (
                      <>
                        <AlertOctagon
                          size={15}
                          style={{
                            verticalAlign: 'text-bottom',
                            marginRight: '6px',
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
                    {rec.urgency_label} ({rec.priority_score}đ)
                  </span>
                </div>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                  {rec.reason}
                </p>
                <div style={{ fontSize: '0.81rem', color: 'var(--accent-emerald)' }}>
                  → {rec.action_step}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 9 Verified Global CP Subsystems Tracker */}
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            9 Hạng mục Hệ thống Tăng Lực chiến Bản Global
          </h2>
          <span className={styles.pill}>
            Kéo thanh % để cập nhật tiến độ thực tế của tài khoản
          </span>
        </div>

        <div className={styles.twoCol}>
          {roster.subsystems.map((sub) => (
            <div key={sub.id} className={styles.rowCard}>
              <div className={styles.rowTop}>
                <strong>{sub.vn_label}</strong>
                <VerifiedBadge status={sub.verified_status} />
              </div>

              <div className={styles.tagRow}>
                <span className={styles.pill}>Global: {sub.global_term}</span>
                <span className={`${styles.pill} ${styles.pillAmber} mono-num`}>
                  Hiệu suất CP: {sub.cp_efficiency_weight}/10
                </span>
              </div>

              <div className={styles.progressTrack}>
                <div
                  className={styles.progressFill}
                  style={{ width: `${sub.completion_percent}%` }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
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
                <span className="mono-num" style={{ fontSize: '0.83rem' }}>
                  {sub.completion_percent}%
                </span>
              </div>

              <input
                type="text"
                className="input-field"
                style={{ minHeight: '34px', fontSize: '0.82rem' }}
                value={sub.current_tier}
                onChange={(e) =>
                  handleSubsystemPercent(
                    sub.id,
                    sub.completion_percent,
                    e.target.value
                  )
                }
              />

              {sub.spending_roi_warning ? (
                <div className={styles.warningBox}>
                  {sub.spending_roi_warning}
                </div>
              ) : (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {sub.bottleneck_note}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
