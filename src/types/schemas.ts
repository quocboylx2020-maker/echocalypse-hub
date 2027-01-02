export type DataFileName =
  | 'account'
  | 'roster'
  | 'teams'
  | 'packs'
  | 'news'
  | 'meta_notes';

export type VerifiedStatus =
  | 'verified'
  | 'unverified'
  | 'expired'
  | 'manual_check_needed';

export type DataOrigin =
  | 'verified_global'
  | 'sample_placeholder'
  | 'user_confirmed';

export type PriorityFocus = 'pve' | 'boss' | 'pvp' | 'balanced';

export type SpendingMode = 'f2p' | 'light_dolphin' | 'banner_investor';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  tag?: string;
}

export interface ScheduleConfig {
  enabled: boolean;
  frequency_label: string;
  cron_expression: string;
  timezone: string;
  tasks: Array<'news' | 'code' | 'budget_check'>;
  news_lookback_days: number;
}

export interface AccountData {
  schema_version: string;
  last_updated: string;
  data_origin: DataOrigin;
  server_region: 'Global';
  platform_list: string[];
  gtarcade_linked: boolean;
  player_level: number | null;
  permission_level: number | null;
  story_progress: string;
  current_cp: number | null;
  spending_mode: SpendingMode;
  exchange_rate_usd_vnd: number;
  budget_vnd_monthly: number;
  budget_vnd_event: number;
  spent_vnd_current_month: number;
  owned_joint_bills: number;
  priority_focus: PriorityFocus;
  redeemed_codes: string[];
  action_checklists: {
    daily: ChecklistItem[];
    next_7_days: ChecklistItem[];
    next_30_days: ChecklistItem[];
  };
  schedule_config: ScheduleConfig;
}

export type GlobalFaction =
  | 'Bifrost Industries'
  | 'Augustine Empire'
  | 'Nebu Alliance'
  | 'Eastrise'
  | 'Special / Other';

export type CaseRarity =
  | 'MR / Witch'
  | 'Anniversary Edition UR'
  | 'UR'
  | 'SSR'
  | 'SR'
  | 'R';

export type CaseElement = 'Fire' | 'Thunder' | 'Wind' | 'Water' | 'Earth';

export type VibrationArmTier = 'none' | 'prototype' | 'exclusive' | 'custom';

export type CaseRole =
  | 'DPS Chủ lực'
  | 'Sát thương đốt / DoT'
  | 'Đỡ đòn / Tank'
  | 'Hỗ trợ / Hồi nộ'
  | 'Khống chế / Debuff'
  | 'Hồi phục / Khiên';

export type OwnershipStatus = 'in_use' | 'benched' | 'unowned';

export interface CharacterEntry {
  id: string;
  name: string;
  faction: GlobalFaction;
  role: CaseRole;
  rarity: CaseRarity;
  element?: CaseElement;
  stars: number;
  level: number;
  augment_tier: number;
  ownership_status: OwnershipStatus;
  vibration_arm_name: string;
  vibration_arm_owned: boolean;
  vibration_arm_stars: number;
  vibration_arm_tier?: VibrationArmTier;
  vibration_arm_modified?: boolean;
  affinity_level?: number;
  costume_owned?: boolean;
  mr_soul_level?: number;
  gear_summary: string;
  skill_tags: string[];
  skill_notes: string;
  is_sample: boolean;
}

export interface CatalogExclusiveArm {
  name: string;
  rarity: string;
  skill_name: string;
  skill_effect: string;
  prototype_name?: string;
}

export interface CatalogCaseEntry {
  id: string;
  slug: string;
  name: string;
  rarity: CaseRarity;
  element?: CaseElement;
  faction: GlobalFaction;
  role: CaseRole;
  class_en: string;
  combat_tag: string;
  tier?: string;
  collab_tag?: string;
  exclusive_arm: CatalogExclusiveArm;
  bond_partners: string[];
  leisure_group_ids: string[];
  costumes: string[];
}

export interface LeisureOrgGroup {
  id: string;
  name: string;
  faction: GlobalFaction;
  description: string;
  member_ids: string[];
  member_names: string[];
}

export interface CatalogData {
  schema_version: string;
  last_updated: string;
  source_url: string;
  total_cases: number;
  rarity_counts: {
    MR: number;
    UR: number;
    SSR: number;
    SR: number;
    R: number;
  };
  cases: CatalogCaseEntry[];
  leisure_groups: LeisureOrgGroup[];
}

export interface CpSubsystemEntry {
  id: string;
  global_term: string;
  vn_label: string;
  unlock_note: string;
  current_tier: string;
  completion_percent: number;
  cp_efficiency_weight: number; // 1..10 (10 = highest CP/resource efficiency)
  spending_roi_warning?: string;
  bottleneck_note: string;
  missing_resource_tag: MissingPieceTag;
  verified_status: VerifiedStatus;
  source_url?: string;
}

export interface RosterData {
  schema_version: string;
  last_updated: string;
  data_origin: DataOrigin;
  characters: CharacterEntry[];
  subsystems: CpSubsystemEntry[];
  screenshot_capture_guide: Array<{
    id: string;
    screen_name: string;
    purpose: string;
    captured: boolean;
  }>;
}

export type TeamModeKey = 'pve' | 'boss' | 'pvp' | 'tower_event';

export interface LineupSlot {
  slot: 1 | 2 | 3 | 4 | 5 | 6;
  row: 'front' | 'back';
  action_order: number;
  character_name: string;
  recommended_stars: number;
  slot_duty: string;
}

export interface TeamSubstitution {
  missing_character: string;
  substitute_options: string[];
  tradeoff_note: string;
}

export interface TeamModePlan {
  mode: TeamModeKey;
  mode_label: string;
  description: string;
  active_relics: string[];
  current_lineup: LineupSlot[];
  target_lineup: LineupSlot[];
  synergy_mechanics: string;
  weaknesses: string[];
  substitutions: TeamSubstitution[];
  upgrade_steps: string[];
}

export interface TeamsData {
  schema_version: string;
  last_updated: string;
  data_origin: DataOrigin;
  modes: TeamModePlan[];
}

export type MissingPieceTag =
  | 'pulls'
  | 'ur_shards'
  | 'vibration_arm'
  | 'chimera'
  | 'relic_artifact'
  | 'elemeno'
  | 'affinity_assistant'
  | 'long_term_iri'
  | 'stamina_progression';

export type PackCategory =
  | 'Free / GT Points'
  | 'Joint Bills (Web +10%)'
  | 'Gói Tháng (Monthly)'
  | 'Battle Pass / Raven Pact'
  | 'Crystal Mining'
  | 'BOGO (Mua 1 Tặng 1)'
  | 'Growth / Support Pack'
  | 'Gói Sự Kiện / Pop-up';

export type RoiTier = 'must_buy' | 'good_value' | 'situational' | 'trap_skip';

export interface TopUpChannelInfo {
  id: string;
  name: string;
  platform: 'Web Official' | 'Steam' | 'Android' | 'Gift Card';
  bonus_percent: number;
  currency_display: string;
  counts_cumulative_immediately: boolean;
  cumulative_rule_note: string;
  fee_fx_warning: string;
  pros: string;
  verified_status: VerifiedStatus;
  source_url: string;
  checked_at: string;
}

export interface TopUpPackEntry {
  id: string;
  name: string;
  category: PackCategory;
  channel: string;
  price_original: number;
  currency: 'USD' | 'VND' | 'GT_POINTS' | 'FREE';
  estimated_vnd: number;
  joint_bills_cost?: number;
  items_received: string[];
  equivalent_pulls_estimate: number;
  value_ratio_score: number; // 100 = baseline standard top-up; 300+ = high value; 999 = free
  roi_tier: RoiTier;
  missing_piece_tags: MissingPieceTag[];
  limit_note: string;
  advisor_note: string;
  verified_status: VerifiedStatus;
  source_url: string;
  checked_at: string;
}

export interface SpendingRecord {
  id: string;
  date: string;
  pack_name: string;
  channel: string;
  amount_vnd: number;
  note?: string;
}

export interface PacksData {
  schema_version: string;
  last_updated: string;
  data_origin: DataOrigin;
  fx_reference_note: string;
  channels: TopUpChannelInfo[];
  packs: TopUpPackEntry[];
  spending_history: SpendingRecord[];
}

export type NewsCategory =
  | 'Banner'
  | 'Sự kiện'
  | 'Gift Code'
  | 'Bảo trì'
  | 'Cập nhật meta'
  | 'Khác';

export interface SourceAccessRecord {
  source_name: string;
  url: string;
  access_state: 'accessible' | 'login_walled' | 'bot_blocked';
  note: string;
  last_checked: string;
}

export interface NewsEntry {
  id: string;
  title: string;
  category: NewsCategory;
  platform_source: string;
  source_url: string;
  published_at: string;
  starts_at?: string;
  ends_at?: string;
  account_impact: string;
  gift_code?: string;
  rewards_summary?: string;
  server_scope: 'Global' | 'SEA_Warning';
  verified_status: VerifiedStatus;
  checked_at: string;
}

export interface NewsData {
  schema_version: string;
  last_updated: string;
  data_origin: DataOrigin;
  sources_matrix: SourceAccessRecord[];
  items: NewsEntry[];
}

export interface MetaNoteItem {
  id: string;
  title: string;
  tag: 'Meta Global' | 'Quy tắc Chi tiêu' | 'Ghi chú Cá nhân';
  content: string;
  updated_at: string;
}

export interface MetaNotesData {
  schema_version: string;
  last_updated: string;
  data_origin: DataOrigin;
  principles: MetaNoteItem[];
}

export interface AllHubData {
  account: AccountData;
  roster: RosterData;
  teams: TeamsData;
  packs: PacksData;
  news: NewsData;
  meta_notes: MetaNotesData;
}
