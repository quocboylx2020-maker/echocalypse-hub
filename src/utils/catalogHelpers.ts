import type {
  CaseRarity,
  CatalogCaseEntry,
  CatalogData,
  CharacterEntry,
  LeisureOrgGroup,
  OwnershipStatus,
} from '../types/schemas';

export const RARITY_SORT_ORDER: Record<CaseRarity, number> = {
  'MR / Witch': 0,
  'Anniversary Edition UR': 1,
  UR: 2,
  SSR: 3,
  SR: 4,
  R: 5,
};

export const OWNERSHIP_SORT_ORDER: Record<OwnershipStatus, number> = {
  in_use: 0,
  benched: 1,
  unowned: 2,
};

export const BIOCHIP_MILESTONES = [0, 10, 20, 30, 45, 60, 80, 100];

export function computeBioChipTier(
  allOwned: boolean,
  totalAffinity: number
): { tier: number; nextMilestone: number | null; progressPct: number } {
  if (!allOwned) {
    return { tier: 0, nextMilestone: 10, progressPct: 0 };
  }
  let tier = 1;
  for (let i = 1; i < BIOCHIP_MILESTONES.length; i += 1) {
    if (totalAffinity >= BIOCHIP_MILESTONES[i]) {
      tier = i + 1;
    } else {
      const prev = BIOCHIP_MILESTONES[i - 1];
      const next = BIOCHIP_MILESTONES[i];
      const progressPct = Math.round(((totalAffinity - prev) / (next - prev)) * 100);
      return { tier, nextMilestone: next, progressPct: Math.max(0, Math.min(100, progressPct)) };
    }
  }
  return { tier, nextMilestone: null, progressPct: 100 };
}

export function buildRosterLookupMaps(characters: CharacterEntry[]) {
  const byId = new Map<string, CharacterEntry>();
  const byName = new Map<string, CharacterEntry>();
  for (const ch of characters) {
    byId.set(ch.id, ch);
    byName.set(ch.name.trim().toLowerCase(), ch);
  }
  return { byId, byName };
}

export function findRosterEntryForCatalog(
  cat: CatalogCaseEntry,
  byId: Map<string, CharacterEntry>,
  byName: Map<string, CharacterEntry>
): CharacterEntry | undefined {
  return byId.get(cat.id) || byName.get(cat.name.trim().toLowerCase());
}

export function createCharacterFromCatalog(
  cat: CatalogCaseEntry,
  defaultLevel = 1,
  ownership: OwnershipStatus = 'unowned'
): CharacterEntry {
  return {
    id: cat.id,
    name: cat.name,
    faction: cat.faction,
    role: cat.role,
    rarity: cat.rarity,
    element: cat.element,
    stars: 0,
    level: ownership === 'unowned' ? 1 : defaultLevel,
    augment_tier: 0,
    ownership_status: ownership,
    vibration_arm_name: cat.exclusive_arm.name,
    vibration_arm_owned: false,
    vibration_arm_stars: 0,
    vibration_arm_tier: 'none',
    vibration_arm_modified: false,
    affinity_level: 0,
    costume_owned: false,
    mr_soul_level: 0,
    gear_summary: ownership === 'unowned' ? 'Chưa sở hữu' : 'Chưa cập nhật gear',
    skill_tags: [cat.class_en, cat.combat_tag].filter(Boolean),
    skill_notes: cat.exclusive_arm.skill_name
      ? `Trấn: ${cat.exclusive_arm.name} (${cat.exclusive_arm.skill_name})`
      : `Trấn: ${cat.exclusive_arm.name}`,
    is_sample: false,
  };
}

export function upsertRosterCharacter(
  existing: CharacterEntry[],
  updated: CharacterEntry
): CharacterEntry[] {
  const nameKey = updated.name.trim().toLowerCase();
  const idx = existing.findIndex(
    (c) => c.id === updated.id || c.name.trim().toLowerCase() === nameKey
  );
  if (idx >= 0) {
    return existing.map((c, i) => (i === idx ? updated : c));
  }
  return [updated, ...existing];
}

export interface MergedCaseItem {
  id: string;
  name: string;
  catalog?: CatalogCaseEntry;
  entry: CharacterEntry;
  inRoster: boolean;
}

export function mergeCatalogWithRoster(
  characters: CharacterEntry[],
  catalog: CatalogData | null,
  defaultLevel = 60
): MergedCaseItem[] {
  const { byId, byName } = buildRosterLookupMaps(characters);
  const usedRosterIds = new Set<string>();
  const items: MergedCaseItem[] = [];

  if (catalog) {
    for (const cat of catalog.cases) {
      const existing = findRosterEntryForCatalog(cat, byId, byName);
      if (existing) {
        usedRosterIds.add(existing.id);
        items.push({
          id: existing.id,
          name: existing.name,
          catalog: cat,
          entry: {
            ...existing,
            element: existing.element ?? cat.element,
            vibration_arm_name:
              existing.vibration_arm_name || cat.exclusive_arm.name,
            vibration_arm_tier:
              existing.vibration_arm_tier ??
              (existing.vibration_arm_owned ? 'exclusive' : 'none'),
          },
          inRoster: true,
        });
      } else {
        items.push({
          id: cat.id,
          name: cat.name,
          catalog: cat,
          entry: createCharacterFromCatalog(cat, defaultLevel, 'unowned'),
          inRoster: false,
        });
      }
    }
  }

  // Keep any custom user-added characters not present in catalog
  for (const ch of characters) {
    if (!usedRosterIds.has(ch.id)) {
      items.push({
        id: ch.id,
        name: ch.name,
        entry: {
          ...ch,
          vibration_arm_tier:
            ch.vibration_arm_tier ??
            (ch.vibration_arm_owned ? 'exclusive' : 'none'),
        },
        inRoster: true,
      });
    }
  }

  items.sort((a, b) => {
    const oo =
      OWNERSHIP_SORT_ORDER[a.entry.ownership_status] -
      OWNERSHIP_SORT_ORDER[b.entry.ownership_status];
    if (oo !== 0) return oo;
    const ro =
      (RARITY_SORT_ORDER[a.entry.rarity] ?? 99) -
      (RARITY_SORT_ORDER[b.entry.rarity] ?? 99);
    if (ro !== 0) return ro;
    return a.name.localeCompare(b.name);
  });

  return items;
}

export function shortRarityLabel(rarity: CaseRarity): string {
  if (rarity === 'MR / Witch') return 'MR';
  if (rarity === 'Anniversary Edition UR') return 'Anniv UR';
  return rarity;
}

export function evaluateLeisureGroups(
  catalog: CatalogData | null,
  characters: CharacterEntry[]
) {
  if (!catalog) {
    return {
      groups: [] as Array<{
        group: LeisureOrgGroup;
        members: Array<{
          id: string;
          name: string;
          cat?: CatalogCaseEntry;
          entry: CharacterEntry;
          owned: boolean;
        }>;
        ownedCount: number;
        missingCount: number;
        allOwned: boolean;
        hasActive: boolean;
        totalAffinity: number;
        bioChip: { tier: number; nextMilestone: number | null; progressPct: number };
      }>,
      activatedCount: 0,
      totalAffinityAll: 0,
      ownedCount: 0,
      costumeCount: 0,
    };
  }

  const { byId, byName } = buildRosterLookupMaps(characters);
  const catById = new Map<string, CatalogCaseEntry>();
  for (const c of catalog.cases) catById.set(c.id, c);

  let ownedCount = 0;
  let totalAffinityAll = 0;
  let costumeCount = 0;
  for (const ch of characters) {
    if (ch.ownership_status !== 'unowned') ownedCount += 1;
    totalAffinityAll += ch.affinity_level ?? 0;
    if (ch.costume_owned) costumeCount += 1;
  }

  let activatedCount = 0;
  const groups = catalog.leisure_groups.map((group) => {
    const members = group.member_ids.map((id, idx) => {
      const cat = catById.get(id);
      const fallbackName = group.member_names[idx] || id;
      const existing =
        byId.get(id) || byName.get(fallbackName.trim().toLowerCase());
      const entry =
        existing ||
        (cat
          ? createCharacterFromCatalog(cat, 1, 'unowned')
          : {
              id,
              name: fallbackName,
              faction: group.faction,
              role: 'DPS Chủ lực' as const,
              rarity: 'SSR' as const,
              stars: 0,
              level: 1,
              augment_tier: 0,
              ownership_status: 'unowned' as const,
              vibration_arm_name: '',
              vibration_arm_owned: false,
              vibration_arm_stars: 0,
              gear_summary: '',
              skill_tags: [],
              skill_notes: '',
              is_sample: false,
            });
      const owned = entry.ownership_status !== 'unowned';
      return {
        id: entry.id,
        name: entry.name,
        cat,
        entry,
        owned,
      };
    });

    const ownedMembers = members.filter((m) => m.owned);
    const allOwned = members.length > 0 && ownedMembers.length === members.length;
    if (allOwned) activatedCount += 1;
    const hasActive = members.some((m) => m.entry.ownership_status === 'in_use');
    const totalAffinity = members.reduce(
      (sum, m) => sum + (m.entry.affinity_level ?? 0),
      0
    );
    const bioChip = computeBioChipTier(allOwned, totalAffinity);

    return {
      group,
      members,
      ownedCount: ownedMembers.length,
      missingCount: members.length - ownedMembers.length,
      allOwned,
      hasActive,
      totalAffinity,
      bioChip,
    };
  });

  // Sort: activated with active squad -> missing 1 with active squad -> other activated -> others
  groups.sort((a, b) => {
    const score = (g: typeof a) => {
      if (g.allOwned && g.hasActive) return 0;
      if (g.hasActive && g.missingCount === 1) return 1;
      if (g.allOwned) return 2;
      if (g.hasActive) return 3;
      if (g.ownedCount > 0) return 4;
      return 5;
    };
    const sa = score(a);
    const sb = score(b);
    if (sa !== sb) return sa - sb;
    return a.group.name.localeCompare(b.group.name);
  });

  return {
    groups,
    activatedCount,
    totalAffinityAll,
    ownedCount,
    costumeCount,
  };
}
