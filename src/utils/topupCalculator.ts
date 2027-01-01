import type {
  AccountData,
  MissingPieceTag,
  PacksData,
  TopUpPackEntry,
} from '../types/schemas';
import type { UpgradeRecommendation } from './cpScoring';

export type SpendTimeframe = 'week' | 'month' | 'banner';
export type SpendGoal = 'pulls' | 'gear_cp' | 'star_up' | 'long_term';

export interface OptimizerOptions {
  includeUnverifiedInGame?: boolean;
  unredeemedCodesCount?: number;
}

export interface EvaluatedPack extends TopUpPackEntry {
  dynamic_vnd: number;
  matched_bottlenecks: string[];
  composite_score: number;
}

export interface OptimizerOutcome {
  verdict: 'buy_recommended' | 'hold_budget';
  verdict_headline: string;
  verdict_explanation: string;
  has_unverified_in_basket: boolean;
  free_claims: EvaluatedPack[];
  recommended_paid_basket: EvaluatedPack[];
  total_paid_vnd: number;
  remaining_budget_vnd: number;
  joint_bills_execution_plan: string;
  hold_scenario_comparison: {
    title: string;
    benefits: string[];
    when_to_choose_hold: string;
  };
  all_ranked_packs: EvaluatedPack[];
}

const GOAL_TAG_WEIGHTS: Record<
  SpendGoal,
  Partial<Record<MissingPieceTag, number>>
> = {
  pulls: { pulls: 35, long_term_iri: 25, ur_shards: 15 },
  gear_cp: {
    vibration_arm: 35,
    chimera: 30,
    relic_artifact: 28,
    stamina_progression: 20,
  },
  star_up: { ur_shards: 40, pulls: 28, vibration_arm: 20 },
  long_term: { long_term_iri: 42, pulls: 25, stamina_progression: 15 },
};

// Verified GTarcade Global Official Web Top-Up tiers (new-topup.gtarcade.com, game_id=2013002)
const VERIFIED_JB_TIERS = [
  { usd: 99.99, jb: 10999, bonus: 1000, label: '10999 JB ($99.99)' },
  { usd: 49.99, jb: 5499, bonus: 500, label: '5499 JB ($49.99)' },
  { usd: 29.99, jb: 3299, bonus: 300, label: '3299 JB ($29.99)' },
  { usd: 14.99, jb: 1649, bonus: 150, label: '1649 JB ($14.99)' },
  { usd: 8.99, jb: 989, bonus: 90, label: '989 JB ($8.99)' },
  { usd: 4.99, jb: 549, bonus: 50, label: '549 JB ($4.99)' },
  { usd: 0.99, jb: 109, bonus: 10, label: '109 JB ($0.99)' },
] as const;

export function planJointBillsTiers(netJbNeeded: number): {
  summary: string;
  totalUsd: number;
  totalJb: number;
  totalBonusJb: number;
} {
  if (netJbNeeded <= 0) {
    return { summary: '', totalUsd: 0, totalJb: 0, totalBonusJb: 0 };
  }

  type Tier = (typeof VERIFIED_JB_TIERS)[number];

  function solve(rem: number): Tier[] {
    if (rem <= 0) return [];
    const singleCover = [...VERIFIED_JB_TIERS]
      .reverse()
      .find((t) => t.jb >= rem);

    const largestBelow = VERIFIED_JB_TIERS.find((t) => t.jb <= rem);
    if (!largestBelow) {
      return singleCover ? [singleCover] : [];
    }

    // Build greedy split starting with largestBelow
    const split: Tier[] = [];
    let left = rem;
    const count = Math.floor(left / largestBelow.jb);
    for (let i = 0; i < count; i += 1) {
      split.push(largestBelow);
    }
    left -= count * largestBelow.jb;
    if (left > 0) {
      split.push(...solve(left));
    }

    if (!singleCover) return split;
    const splitUsd = split.reduce((s, t) => s + t.usd, 0);
    // Prefer 1 clean checkout over 4-5 micro $0.99 charges when within $0.15
    if (singleCover.usd <= splitUsd + 0.15) {
      return [singleCover];
    }
    return split;
  }

  const chosen = solve(netJbNeeded);
  const counts = new Map<string, number>();
  let totalUsd = 0;
  let totalJb = 0;
  let totalBonusJb = 0;

  for (const tier of chosen) {
    counts.set(tier.label, (counts.get(tier.label) || 0) + 1);
    totalUsd += tier.usd;
    totalJb += tier.jb;
    totalBonusJb += tier.bonus;
  }

  const summary = Array.from(counts.entries())
    .map(([label, qty]) => (qty > 1 ? `${qty}× ${label}` : label))
    .join(' + ');

  return {
    summary,
    totalUsd: Number(totalUsd.toFixed(2)),
    totalJb,
    totalBonusJb,
  };
}

export function optimizeTopUpPlan(
  budgetVndInput: number,
  timeframe: SpendTimeframe,
  goal: SpendGoal,
  account: AccountData,
  packsData: PacksData,
  bottlenecks: UpgradeRecommendation[],
  options: OptimizerOptions = {}
): OptimizerOutcome {
  const { includeUnverifiedInGame = true, unredeemedCodesCount = 0 } = options;
  const fx = account.exchange_rate_usd_vnd || 25500;
  const topTags = new Map<MissingPieceTag, string>();
  for (const b of bottlenecks.filter((x) => !x.is_warning).slice(0, 4)) {
    if (!topTags.has(b.resource_tag)) {
      topTags.set(b.resource_tag, b.title);
    }
  }

  const goalWeights = GOAL_TAG_WEIGHTS[goal];

  const evaluated: EvaluatedPack[] = packsData.packs.map((pack) => {
    const dynamic_vnd =
      pack.currency === 'USD'
        ? Math.round(pack.price_original * fx)
        : pack.currency === 'VND'
          ? pack.price_original
          : 0;

    const matched_bottlenecks: string[] = [];
    let tagBonus = 0;
    for (const tag of pack.missing_piece_tags) {
      const matchedTitle = topTags.get(tag);
      if (matchedTitle) {
        matched_bottlenecks.push(matchedTitle);
        tagBonus += 25;
      }
      tagBonus += goalWeights[tag] ?? 0;
    }

    let timeframeBonus = 0;
    if (timeframe === 'month' && pack.category === 'Gói Tháng (Monthly)') {
      timeframeBonus += 45;
    } else if (
      timeframe === 'banner' &&
      (pack.category === 'BOGO (Mua 1 Tặng 1)' ||
        pack.category === 'Battle Pass / Raven Pact')
    ) {
      timeframeBonus += 35;
    }

    const trapPenalty = pack.roi_tier === 'trap_skip' ? -250 : 0;
    const composite_score =
      pack.value_ratio_score + tagBonus + timeframeBonus + trapPenalty;

    return {
      ...pack,
      dynamic_vnd,
      matched_bottlenecks,
      composite_score,
    };
  });

  const free_claims = evaluated.filter((p) => p.dynamic_vnd === 0);
  const paidCandidates = evaluated
    .filter(
      (p) =>
        p.dynamic_vnd > 0 &&
        p.roi_tier !== 'trap_skip' &&
        p.verified_status !== 'expired' &&
        (includeUnverifiedInGame || p.verified_status === 'verified') &&
        // Avoid double-selecting both raw Joint Bills AND the in-game pack funded by Joint Bills
        p.category !== 'Joint Bills (Web +10%)'
    )
    .sort((a, b) => b.composite_score - a.composite_score);

  const monthlyCapRemaining = Math.max(
    0,
    account.budget_vnd_monthly - account.spent_vnd_current_month
  );
  const effectiveCap = Math.max(0, budgetVndInput);

  const basket: EvaluatedPack[] = [];
  let spent = 0;

  for (const item of paidCandidates) {
    if (spent + item.dynamic_vnd <= effectiveCap) {
      basket.push(item);
      spent += item.dynamic_vnd;
    }
  }

  // Fallback: if no direct/in-game packs fit (or strict verified mode), check verified Joint Bills tiers
  if (basket.length === 0 && effectiveCap >= Math.round(0.99 * fx)) {
    const jbCandidates = evaluated
      .filter(
        (p) =>
          p.category === 'Joint Bills (Web +10%)' &&
          p.verified_status === 'verified' &&
          p.dynamic_vnd <= effectiveCap
      )
      .sort((a, b) => b.dynamic_vnd - a.dynamic_vnd);
    if (jbCandidates.length > 0) {
      basket.push(jbCandidates[0]);
      spent += jbCandidates[0].dynamic_vnd;
    }
  }

  const exceedsMonthlyDiscipline =
    budgetVndInput > monthlyCapRemaining && account.budget_vnd_monthly > 0;
  const shouldHold =
    effectiveCap < Math.round(0.99 * fx) ||
    basket.length === 0 ||
    (timeframe === 'banner' &&
      goal === 'pulls' &&
      effectiveCap < Math.round(4.99 * fx));

  const has_unverified_in_basket = basket.some(
    (p) => p.verified_status !== 'verified'
  );

  // Build exact Joint Bills execution plan accounting for owned_joint_bills
  const jbFundedPacks = basket.filter(
    (p) => (p.joint_bills_cost ?? 0) > 0 || p.channel === 'ch-gtarcade-web-topup'
  );
  const requiredJb = jbFundedPacks.reduce(
    (sum, p) =>
      sum +
      ((p.joint_bills_cost ?? 0) > 0
        ? (p.joint_bills_cost ?? 0)
        : Math.round(p.price_original * 100)),
    0
  );
  const webShopDirectUsd = basket
    .filter((p) => p.channel === 'ch-gtarcade-web-shop' && p.currency === 'USD')
    .reduce((sum, p) => sum + p.price_original, 0);

  let joint_bills_execution_plan =
    'Chưa cần thanh toán tiền mặt — chỉ cần nhận đủ các gói Free & đổi điểm GT Points trên shop.gtarcade.com.';

  if (requiredJb > 0) {
    const ownedJb = Math.max(0, account.owned_joint_bills || 0);
    const netJbNeeded = Math.max(0, requiredJb - ownedJb);

    if (netJbNeeded === 0) {
      joint_bills_execution_plan = `Bạn đang có sẵn ${ownedJb.toLocaleString('vi-VN')} Joint Bills (cần ${requiredJb.toLocaleString('vi-VN')} JB) — ĐỦ thanh toán các gói trong game mà KHÔNG cần nạp thêm tiền mặt! Chờ đúng ngày mở sự kiện Tích Nạp trong game rồi tiêu.${
        webShopDirectUsd > 0
          ? ` (Lưu ý: Gói GTarcade Web Shop trị giá $${webShopDirectUsd.toFixed(2)} thanh toán riêng trên web shop).`
          : ''
      }`;
    } else {
      const jbPlan = planJointBillsTiers(netJbNeeded);
      const excessJb = ownedJb + jbPlan.totalJb - requiredJb;
      joint_bills_execution_plan = `Bước 1: Cần ${requiredJb.toLocaleString('vi-VN')} JB${ownedJb > 0 ? ` (đã có sẵn ${ownedJb.toLocaleString('vi-VN')} JB, cần nạp thêm ${netJbNeeded.toLocaleString('vi-VN')} JB)` : ''}. Lên new-topup.gtarcade.com (Global) nạp: ${jbPlan.summary} (tổng ~$${jbPlan.totalUsd}, nhận ${jbPlan.totalJb.toLocaleString('vi-VN')} JB gồm +${jbPlan.totalBonusJb} JB miễn phí${excessJb > 0 ? `, còn dư ${excessJb} JB tích lũy` : ''}). Bước 2: Chờ đúng ngày mở sự kiện Tích Nạp trong game rồi mới tiêu Joint Bills mua gói để ăn kép!`;
    }
  } else if (webShopDirectUsd > 0) {
    joint_bills_execution_plan = `Thanh toán trực tiếp $${webShopDirectUsd.toFixed(2)} trên GTarcade Official Web Shop (shop.gtarcade.com, game_id=2013002) để nhận thêm điểm GT Points đổi tài nguyên 0đ.`;
  }

  const verdict = shouldHold ? 'hold_budget' : 'buy_recommended';
  const verdict_headline = shouldHold
    ? 'Khuyến nghị: Chưa nên nạp đợt này — Giữ ngân sách chờ Banner / Tích Nạp sau'
    : exceedsMonthlyDiscipline
      ? `Giỏ tối ưu trong tầm ${spent.toLocaleString('vi-VN')} ₫ (Lưu ý: Vượt hạn mức tháng còn lại ${monthlyCapRemaining.toLocaleString('vi-VN')} ₫)`
      : `Giỏ tối ưu: ${basket.length} gói trả phí (${spent.toLocaleString('vi-VN')} ₫) + ${free_claims.length} mục 0đ`;

  const verdict_explanation = shouldHold
    ? 'Ngân sách nhập vào hiện chưa đủ chạm mốc gói nền tảng có ROI cao (như Thẻ tháng $4.99 qua Joint Bills) hoặc chưa đủ tạo bước nhảy đột phá sao/trấn cho đội hình. Nạp lẻ gói nhỏ lúc này rất dễ rơi vào bẫy FOMO mà CP không đổi khác biệt.'
    : `Các gói được chọn khớp trực tiếp với nút thắt đội hình hiện tại và tối đa hóa tỷ lệ tài nguyên/VNĐ thông qua cơ chế +10% Joint Bills trên cổng Web chính thức.`;

  const freeCodeBullet =
    unredeemedCodesCount > 0
      ? `Vẫn thu về nguyên liệu Chimera, Artifact Matrix từ GTarcade Shop Free + ${unredeemedCodesCount} Gift Code Global bạn chưa nhập.`
      : 'Vẫn thu về nguyên liệu Chimera, Artifact Matrix và gói Nutrient Solution hoàn toàn miễn phí từ GTarcade Web Shop & các đợt Gift Code Global.';

  return {
    verdict,
    verdict_headline,
    verdict_explanation,
    has_unverified_in_basket,
    free_claims,
    recommended_paid_basket: basket,
    total_paid_vnd: spent,
    remaining_budget_vnd: Math.max(0, effectiveCap - spent),
    joint_bills_execution_plan,
    hold_scenario_comparison: {
      title: 'Kịch bản Đối chiếu: Giữ Ngân Sách / Không Nạp Đợt Này (0 ₫)',
      benefits: [
        `Bảo toàn trọn vẹn ${effectiveCap.toLocaleString('vi-VN')} ₫ cộng dồn sang đợt Anniversary UR / MR chủ lực kế tiếp.`,
        freeCodeBullet,
        'Tránh mua gói khi chưa đủ vé chạm mốc bảo hiểm (pity) của Banner — nguyên nhân số 1 gây thọt tài khoản Dolphin.',
      ],
      when_to_choose_hold:
        'Chọn KHÔNG NẠP nếu banner hiện tại không phải Carry/Vibration Arm cốt lõi của đội hình mục tiêu, hoặc trong game đang không có sự kiện Tích Nạp song hành.',
    },
    all_ranked_packs: evaluated.sort(
      (a, b) => b.composite_score - a.composite_score
    ),
  };
}
