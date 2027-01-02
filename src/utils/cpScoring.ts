import type {
  AccountData,
  CatalogData,
  CharacterEntry,
  MissingPieceTag,
  PriorityFocus,
  RosterData,
} from '../types/schemas';

export interface UpgradeRecommendation {
  id: string;
  title: string;
  source_type: 'Nhân vật chủ lực' | 'Hệ thống CP' | 'Chống lãng phí';
  priority_score: number; // 0..100 integer
  urgency_label: 'Khẩn cấp (#1)' | 'Ưu tiên cao' | 'Trung bình' | 'Cảnh báo Né';
  reason: string;
  action_step: string;
  resource_tag: MissingPieceTag;
  is_warning?: boolean;
}

const FOCUS_BOOST: Record<PriorityFocus, Partial<Record<MissingPieceTag, number>>> = {
  balanced: {
    vibration_arm: 10,
    ur_shards: 8,
    elemeno: 9,
    affinity_assistant: 7,
    chimera: 6,
  },
  pve: {
    stamina_progression: 10,
    vibration_arm: 9,
    elemeno: 9,
    relic_artifact: 7,
  },
  boss: {
    vibration_arm: 12,
    ur_shards: 10,
    chimera: 9,
    affinity_assistant: 7,
  },
  pvp: {
    ur_shards: 12,
    vibration_arm: 11,
    relic_artifact: 9,
  },
};

function isTopTierRarity(rarity: CharacterEntry['rarity']): boolean {
  return (
    rarity === 'MR / Witch' ||
    rarity === 'Anniversary Edition UR' ||
    rarity === 'UR'
  );
}

function isHighRarityCarry(c: CharacterEntry): boolean {
  const carryOrCore =
    c.role === 'DPS Chủ lực' ||
    c.role === 'Sát thương đốt / DoT' ||
    c.role === 'Hỗ trợ / Hồi nộ';
  return isTopTierRarity(c.rarity) && carryOrCore;
}

export function analyzeCpBottlenecks(
  account: AccountData,
  roster: RosterData,
  catalog?: CatalogData | null
): UpgradeRecommendation[] {
  const recs: UpgradeRecommendation[] = [];
  const activeChars = roster.characters.filter(
    (c) => c.ownership_status === 'in_use'
  );
  const benchedTopTier = roster.characters.filter(
    (c) => c.ownership_status === 'benched' && isTopTierRarity(c.rarity)
  );
  const focusBoosts = FOCUS_BOOST[account.priority_focus] || FOCUS_BOOST.balanced;

  const catalogById = new Map<string, CatalogData['cases'][number]>();
  const catalogByName = new Map<string, CatalogData['cases'][number]>();
  if (catalog) {
    for (const c of catalog.cases) {
      catalogById.set(c.id, c);
      catalogByName.set(c.name.trim().toLowerCase(), c);
    }
  }

  // 1. Check active UR/MR Carry missing exclusive Vibration Arm (or stuck on Prototype SR)
  for (const ch of activeChars) {
    const cat =
      catalogById.get(ch.id) || catalogByName.get(ch.name.trim().toLowerCase());
    const armLabel = cat?.exclusive_arm.name || ch.vibration_arm_name || 'Trấn độc quyền';
    const isPrototypeOnly =
      ch.vibration_arm_owned && ch.vibration_arm_tier === 'prototype';

    if (isHighRarityCarry(ch) && (!ch.vibration_arm_owned || isPrototypeOnly)) {
      const baseScore = ch.role === 'DPS Chủ lực' ? 96 : 86;
      const adjustedBase = isPrototypeOnly ? baseScore - 4 : baseScore;
      recs.push({
        id: `rec-arm-${ch.id}`,
        title: isPrototypeOnly
          ? `Nâng Prototype → Trấn chuẩn [${armLabel}] cho ${ch.name}`
          : `Mở Vibration Arm [${armLabel}] cho ${ch.name} (${ch.rarity})`,
        source_type: 'Nhân vật chủ lực',
        priority_score: Math.round(
          Math.min(100, adjustedBase + (focusBoosts.vibration_arm ?? 0) * 0.3)
        ),
        urgency_label: 'Khẩn cấp (#1)',
        reason: isPrototypeOnly
          ? `${ch.name} mới đang gắn bản Prototype SR, chỉ đạt một phần nhỏ chỉ số & nội tại so với [${armLabel}] gốc.`
          : `${ch.name} đang là ${ch.role} trong đội hình chính nhưng chưa có [${armLabel}], làm mất hiệu ứng cường hóa kỹ năng cốt lõi và lượng lớn ATK cơ bản.`,
        action_step: `Ưu tiên vé Calibration / hòm chọn [${armLabel}] cho ${ch.name} trước khi quay thêm tướng phụ mới.`,
        resource_tag: 'vibration_arm',
      });
    }
  }

  // 2. Check active UR/MR below 3-star breakthrough milestone
  for (const ch of activeChars) {
    if (isTopTierRarity(ch.rarity) && ch.stars < 3) {
      const score =
        (ch.role === 'DPS Chủ lực' ? 88 : 79) +
        (3 - ch.stars) * 2 +
        (focusBoosts.ur_shards ?? 0) * 0.3;
      recs.push({
        id: `rec-star-${ch.id}`,
        title: `Đột phá ${ch.name} từ ${ch.stars}★ lên mốc 3★`,
        source_type: 'Nhân vật chủ lực',
        priority_score: Math.round(Math.min(97, score)),
        urgency_label: 'Ưu tiên cao',
        reason: `Mốc 3★ trên ${ch.rarity} mở bước nhảy lớn về hệ số Pneuma/Luminize Skill và nhịp hồi Rage.`,
        action_step: `Tập trung mảnh chọn hoặc tích lượt quay rerun cho ${ch.name}; tránh dừng ở quá nhiều tướng 0★–1★.`,
        resource_tag: 'ur_shards',
      });
    }
  }

  // 3a. Detect uneven level spread in active squad (breaks Set Resonance)
  if (activeChars.length >= 2) {
    const levels = activeChars.map((c) => c.level);
    const maxLv = Math.max(...levels);
    const minLv = Math.min(...levels);
    if (maxLv - minLv >= 6) {
      recs.push({
        id: 'rec-resonance-balance',
        title: `Cân bằng cấp độ & trang bị 6 vị trí (Đang lệch ${minLv} vs ${maxLv})`,
        source_type: 'Chống lãng phí',
        priority_score: 85,
        urgency_label: 'Ưu tiên cao',
        reason:
          'Nâng lệch quá sâu giữa các vị trí ra trận khiến tài khoản mất mốc Cộng hưởng đồng cấp (Set Resonance) toàn đội.',
        action_step:
          'Đưa toàn bộ 6 vị trí lên cùng mốc cộng hưởng chẵn (+30 / +40 / +50) rồi mới dồn phần dư cho Carry Slot 4.',
        resource_tag: 'stamina_progression',
      });
    }
  }

  // 3b. Detect SSR/SR over-investment compared to active UR/MR carries or benched UR/MR
  const activeTopTier = activeChars.filter((c) => isTopTierRarity(c.rarity));
  const activeLowerDps = activeChars.filter(
    (c) =>
      (c.rarity === 'SSR' || c.rarity === 'SR') &&
      (c.role === 'DPS Chủ lực' || c.role === 'Sát thương đốt / DoT')
  );

  if (activeLowerDps.length > 0 && activeTopTier.length > 0) {
    const minTopAugment = Math.min(...activeTopTier.map((c) => c.augment_tier));
    const overInvested = activeLowerDps.find(
      (c) => c.augment_tier > minTopAugment || c.vibration_arm_stars >= 2
    );
    if (overInvested) {
      recs.push({
        id: `rec-ssr-overinvest-${overInvested.id}`,
        title: `Ngừng dồn tài nguyên hiếm vào ${overInvested.name} (${overInvested.rarity})`,
        source_type: 'Chống lãng phí',
        priority_score: 46,
        urgency_label: 'Cảnh báo Né',
        reason: `${overInvested.name} là ${overInvested.rarity} chuyển tiếp nhưng đang có bậc Augment/Trấn cao hơn hoặc ngang dàn UR/MR chủ lực.`,
        action_step:
          'Giữ nguyên hiện trạng làm DPS tạm thời; chỉ nâng miễn phí và chuẩn bị chuyển bộ trang bị sang UR/MR mới.',
        resource_tag: 'ur_shards',
        is_warning: true,
      });
    }
  }

  if (activeLowerDps.length > 0 && benchedTopTier.length > 0) {
    recs.push({
      id: 'rec-benched-ur-available',
      title: `Xem xét thay ${activeLowerDps[0].name} bằng ${benchedTopTier[0].name} (${benchedTopTier[0].rarity} đang Dự bị)`,
      source_type: 'Nhân vật chủ lực',
      priority_score: 76,
      urgency_label: 'Ưu tiên cao',
      reason: `Bạn đã sở hữu ${benchedTopTier[0].name} (${benchedTopTier[0].rarity} ${benchedTopTier[0].stars}★) trong kho nhưng vẫn đang dùng ${activeLowerDps[0].name} (${activeLowerDps[0].rarity}) ra trận.`,
      action_step:
        'Kế thừa cấp trang bị sang tướng UR/MR dự bị nếu vai trò phù hợp để tối ưu trần lực chiến dài hạn.',
      resource_tag: 'ur_shards',
    });
  }

  // 3c. Leisure Center Organizational Chart (Bio-Chip Power) opportunities
  if (catalog && catalog.leisure_groups.length > 0) {
    const ownedMap = new Map<string, CharacterEntry>();
    for (const c of roster.characters) {
      if (c.ownership_status !== 'unowned') {
        ownedMap.set(c.id, c);
        ownedMap.set(c.name.trim().toLowerCase(), c);
      }
    }
    const activeSet = new Set(activeChars.map((c) => c.id));
    let leisureAdded = 0;

    for (const group of catalog.leisure_groups) {
      if (leisureAdded >= 2) break;
      const hasActive = group.member_ids.some((id) => activeSet.has(id));
      if (!hasActive) continue;

      const ownedMembers = group.member_ids
        .map((id, idx) => ownedMap.get(id) || ownedMap.get(group.member_names[idx].trim().toLowerCase()))
        .filter((x): x is CharacterEntry => Boolean(x));

      const missingCount = group.member_ids.length - ownedMembers.length;
      const totalAff = ownedMembers.reduce((sum, m) => sum + (m.affinity_level ?? 0), 0);

      if (missingCount === 0 && totalAff < 15) {
        recs.push({
          id: `rec-leisure-aff-${group.id}`,
          title: `Tăng Thân mật nhóm [${group.name}] trong Leisure Center (${totalAff}/15)`,
          source_type: 'Hệ thống CP',
          priority_score: Math.round(
            Math.min(82, 66 + (focusBoosts.affinity_assistant ?? 0) * 0.8)
          ),
          urgency_label: 'Ưu tiên cao',
          reason: `Bạn đã sở hữu đủ ${group.member_names.length}/${group.member_names.length} Case (${group.member_names.join(', ')}). Dồn quà Affinity để nâng cấp Bio-Chip Power miễn phí!`,
          action_step: `Mở Tab Leisure Center → nhóm [${group.name}] và nâng Affinity đều cho các thành viên.`,
          resource_tag: 'affinity_assistant',
        });
        leisureAdded += 1;
      } else if (missingCount === 1) {
        const missingIdx = group.member_ids.findIndex(
          (id, idx) => !ownedMap.get(id) && !ownedMap.get(group.member_names[idx].trim().toLowerCase())
        );
        const missingId = group.member_ids[missingIdx];
        const missingCat = catalogById.get(missingId);
        const missingName = group.member_names[missingIdx] || '1 Case';
        const easyUnlock =
          missingCat &&
          (missingCat.rarity === 'R' ||
            missingCat.rarity === 'SR' ||
            missingCat.rarity === 'SSR');
        if (easyUnlock) {
          recs.push({
            id: `rec-leisure-unlock-${group.id}`,
            title: `Mở khóa ${missingName} (${missingCat.rarity}) để kích Bio-Chip [${group.name}]`,
            source_type: 'Hệ thống CP',
            priority_score: Math.round(
              Math.min(78, 60 + (focusBoosts.affinity_assistant ?? 0) * 0.6)
            ),
            urgency_label: 'Trung bình',
            reason: `Nhóm có tướng đang ra trận nhưng chỉ còn thiếu duy nhất ${missingName} (${missingCat.rarity}) để kích hoạt Bio-Chip Power toàn đội.`,
            action_step: `Tìm mảnh ${missingName} qua Wish List / Advanced Draw / Shop đổi mảnh để hoàn tất tổ chức trong Leisure Center.`,
            resource_tag: 'affinity_assistant',
          });
          leisureAdded += 1;
        }
      }
    }
  }

  // 4. Score all Global CP Subsystems by deficit * efficiency_weight
  for (const sub of roster.subsystems) {
    if (sub.spending_roi_warning) {
      recs.push({
        id: `rec-warn-${sub.id}`,
        title: `Kỷ luật tài nguyên: ${sub.vn_label}`,
        source_type: 'Chống lãng phí',
        priority_score: 38,
        urgency_label: 'Cảnh báo Né',
        reason: sub.spending_roi_warning,
        action_step:
          'Chỉ dùng nguyên liệu miễn phí từ nhiệm vụ ngày & Gift Code; giữ nguyên ngân sách cho Carry và Vibration Arm.',
        resource_tag: sub.missing_resource_tag,
        is_warning: true,
      });
      continue;
    }

    // Special boost if player_level >= 60 and Elemenos completion < 50%
    const lv60ElemenoBoost =
      sub.id === 'sub-elemenos' &&
      (account.player_level ?? 60) >= 60 &&
      sub.completion_percent < 50
        ? 14
        : 0;

    const deficitRatio = Math.max(0, 100 - sub.completion_percent) / 100;
    const rawScore =
      deficitRatio * sub.cp_efficiency_weight * 9.2 +
      lv60ElemenoBoost +
      (focusBoosts[sub.missing_resource_tag] ?? 0) * 0.5;

    const rounded = Math.round(Math.min(95, rawScore));
    if (rounded >= 42) {
      recs.push({
        id: `rec-sub-${sub.id}`,
        title: `${sub.vn_label} (Tiến độ ${sub.completion_percent}%)`,
        source_type: 'Hệ thống CP',
        priority_score: rounded,
        urgency_label:
          rounded >= 84
            ? 'Khẩn cấp (#1)'
            : rounded >= 68
              ? 'Ưu tiên cao'
              : 'Trung bình',
        reason: sub.bottleneck_note,
        action_step: `${sub.unlock_note}. Hiện tại: ${sub.current_tier}.`,
        resource_tag: sub.missing_resource_tag,
      });
    }
  }

  return recs.sort((a, b) => {
    if (a.is_warning && !b.is_warning) return 1;
    if (!a.is_warning && b.is_warning) return -1;
    return b.priority_score - a.priority_score;
  });
}
