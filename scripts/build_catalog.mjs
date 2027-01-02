#!/usr/bin/env node
/**
 * Build public/data/catalog.json from gacha.gg's Echocalypse: Scarlet Covenant database.
 * Extracts all 177 playable Cases (MR, UR, SSR, SR, R), Exclusive Vibration Arms (+ SR Prototypes),
 * deploy bonds, Leisure Center Organizational Chart groups (Synergies), elements, and costumes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'public', 'data', 'catalog.json');
const BASE_URL = 'https://www.gacha.gg';
const CONCURRENCY = 10;
const MAX_RETRIES = 3;

const COLLAB_TAGS = {
  albedo: 'Overlord',
  shalltear: 'Overlord',
  'elie-macdowell': 'Trails to Azure',
  renne: 'Trails to Azure',
  'rixia-mao': 'Trails to Azure',
};

const RARITY_ORDER = {
  'MR / Witch': 0,
  'Anniversary Edition UR': 1,
  UR: 2,
  SSR: 3,
  SR: 4,
  R: 5,
};

const RARITY_MAP = {
  MR: 'MR / Witch',
  UR: 'UR',
  SSR: 'SSR',
  SR: 'SR',
  R: 'R',
};

const FACTION_MAP = {
  Bifrost: 'Bifrost Industries',
  'Bifrost Industries': 'Bifrost Industries',
  Empire: 'Augustine Empire',
  Augustine: 'Augustine Empire',
  'Augustine Empire': 'Augustine Empire',
  Nebu: 'Nebu Alliance',
  'Nebu Alliance': 'Nebu Alliance',
  Eastrise: 'Eastrise',
};

const VALID_ELEMENTS = new Set(['Fire', 'Thunder', 'Wind', 'Water', 'Earth']);

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function decodeHtmlEntities(str) {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function extractRscStream(html) {
  const chunks = [];
  const regex = /self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)/g;
  let m;
  while ((m = regex.exec(html)) !== null) {
    try {
      chunks.push(JSON.parse(`"${m[1]}"`));
    } catch {
      // Skip malformed non-JSON push chunk
    }
  }
  return chunks.join('');
}

async function fetchText(url) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'EchoHub-CatalogBuilder/1.0 (+https://github.com/quocboylx2020-maker/echocalypse-hub)',
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
  }
  throw lastErr;
}

function cleanText(raw, maxLen = 180) {
  const text = decodeHtmlEntities(
    String(raw || '')
      .replace(/\\n/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 100 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function extractDdValue(rsc, label) {
  // Matches ["$","dt",null,{"children":"Class"}],["$","dd",null,{"children":[["$","img",...],"DPS"]}]]}]
  const marker = `"dt",null,{"children":"${label}"}],["$","dd",null,{"children":`;
  const idx = rsc.indexOf(marker);
  if (idx === -1) return '';
  const windowStr = rsc.slice(idx + marker.length, idx + marker.length + 360);
  const endIdx = windowStr.indexOf(']}]]');
  const inner = endIdx >= 0 ? windowStr.slice(0, endIdx) : windowStr.slice(0, 220);
  // Extract the trailing literal string after optional img element
  const tailMatch = inner.match(/,"([A-Za-z ]+)"$/);
  if (tailMatch) return tailMatch[1].trim();
  const strings = [...inner.matchAll(/"([A-Za-z][A-Za-z ]*)"/g)].map((m) => m[1]);
  const filtered = strings.filter(
    (s) => !['img', 'src', 'alt', 'className', 'children', 'dd', 'dt', 'null'].includes(s)
  );
  return filtered[filtered.length - 1] || '';
}

function extractRoleOrTactics(rsc, label) {
  const re = new RegExp(`"children":"${label}"\\}\\],\\["\\$","span",null,\\{"className":"[^"]*","children":"([^"]+)"`);
  const m = rsc.match(re);
  return m ? cleanText(m[1], 60) : '';
}

function mapRole(classStr, combatTag, activeSkillText) {
  const c = String(classStr || '').trim();
  if (c === 'Tank') return 'Đỡ đòn / Tank';
  if (c === 'Support') return 'Hỗ trợ / Hồi nộ';
  if (c === 'Healing') return 'Hồi phục / Khiên';
  if (c === 'Control') return 'Khống chế / Debuff';
  const hay = `${combatTag} ${activeSkillText}`.toLowerCase();
  if (/\b(burn|bleed|scorch|poison|dot|ignite|flame)\b/.test(hay)) {
    return 'Sát thương đốt / DoT';
  }
  return 'DPS Chủ lực';
}

function parseTierMap(tierHtml) {
  const tierMap = new Map();
  const rsc = extractRscStream(tierHtml);

  // Extract character names inside "New, not ranked yet"
  const newBlock = rsc.split('New, not ranked yet')[1]?.split('"Tier list"')[0] || '';
  for (const m of newBlock.matchAll(/\/echocalypse\/characters\/([a-z0-9-]+)/g)) {
    tierMap.set(m[1], 'New');
  }

  // Fallback parse from meta descriptions on individual pages happens too;
  // also parse tier sections if present in HTML.
  const tierSections = tierHtml.matchAll(/>([SABCD])<\/(?:span|div|h\d)>([\s\S]{0,6000}?)(?=>[SABCD]<\/(?:span|div|h\d)>|What each Echocalypse)/g);
  for (const sec of tierSections) {
    const tier = sec[1];
    for (const m of sec[2].matchAll(/\/echocalypse\/characters\/([a-z0-9-]+)/g)) {
      if (!tierMap.has(m[1])) {
        tierMap.set(m[1], tier);
      }
    }
  }
  return tierMap;
}

function extractArmInfo(rsc, baseRarity) {
  const armSplit = rsc.split('"Exclusive Vibration Arm"')[1];
  if (!armSplit) {
    return {
      name: '',
      rarity: baseRarity,
      skill_name: '',
      skill_effect: '',
      prototype_name: undefined,
    };
  }
  const armBlock = armSplit.split('"Bonds"')[0].split('"Synergies"')[0].split('"Codex bonus"')[0];
  const cards = armBlock.split('card p-5').slice(1);
  if (cards.length === 0) {
    return {
      name: '',
      rarity: baseRarity,
      skill_name: '',
      skill_effect: '',
      prototype_name: undefined,
    };
  }

  const card0 = cards[0];
  const name = decodeHtmlEntities(
    card0.match(/"text-xl font-bold text-text","children":"([^"]+)"/)?.[1] || ''
  );
  const armRarityMatch = card0.match(/"text-base text-muted","children":\["([A-Z]+)"/);
  const rarity = armRarityMatch ? armRarityMatch[1] : baseRarity;

  let skillName = '';
  let skillEffect = '';
  const skillMatch = card0.match(
    /"font-semibold text-text","children":\["([^"]+)",":"\]\}\]," ","((?:\\.|[^"\\])*)"/
  );
  if (skillMatch) {
    skillName = decodeHtmlEntities(skillMatch[1]);
    skillEffect = cleanText(skillMatch[2], 180);
  } else {
    const skillOnly = card0.match(/"font-semibold text-text","children":\["([^"]+)",":"\]/);
    if (skillOnly) skillName = decodeHtmlEntities(skillOnly[1]);
    const descMatch = card0.match(/"mt-3 text-lg text-lighter italic","children":"((?:\\.|[^"\\])*)"/);
    if (descMatch && !skillEffect) {
      skillEffect = cleanText(descMatch[1], 180);
    }
  }

  let prototypeName;
  if (cards.length > 1) {
    const protoMatch = cards[1].match(/"text-xl font-bold text-text","children":"([^"]+)"/);
    if (protoMatch && /^Prototype/i.test(protoMatch[1])) {
      prototypeName = decodeHtmlEntities(protoMatch[1]);
    }
  }

  return {
    name,
    rarity,
    skill_name: skillName,
    skill_effect: skillEffect,
    prototype_name: prototypeName,
  };
}

function extractBonds(rsc, selfName) {
  // Use the section header occurrence rather than the top tab label {"name":"Bonds",...}
  const marker = '"children":"Bonds"}]';
  const bondIdx = rsc.lastIndexOf(marker);
  if (bondIdx === -1) return [];
  const bondBlock = rsc.slice(bondIdx).split('"Synergies"')[0].split('"Codex bonus"')[0];
  const partners = new Set();

  for (const m of bondBlock.matchAll(/\/echocalypse\/characters\/[a-z0-9-]+","prefetch":false,"className":"[^"]+","children":"([^"]+)"/g)) {
    const p = decodeHtmlEntities(m[1]).trim();
    if (p && p.toLowerCase() !== selfName.toLowerCase()) {
      partners.add(p);
    }
  }

  return [...partners];
}

function extractSynergies(rsc) {
  const synSplit = rsc.split('"Synergies"')[1];
  if (!synSplit) return [];
  const synBlock = synSplit.split('"Codex bonus"')[0].split('"Upgrade costs"')[0];
  const cards = synBlock.split('card p-5').slice(1);
  const groups = [];

  for (const card of cards) {
    const groupName = decodeHtmlEntities(
      card.match(/"text-xl font-bold text-text","children":"([^"]+)"/)?.[1] || ''
    );
    if (!groupName) continue;
    const descMatch = card.match(/"mt-1 text-lg text-lighter","children":"((?:\\.|[^"\\])*)"/);
    const groupDesc = descMatch ? cleanText(descMatch[1], 180) : '';
    const members = [];
    for (const m of card.matchAll(/\/echocalypse\/characters\/([a-z0-9-]+)","prefetch":false,"className":"[^"]+","children":"([^"]+)"/g)) {
      members.push({
        slug: m[1],
        name: decodeHtmlEntities(m[2]),
      });
    }
    groups.push({ name: groupName, description: groupDesc, members });
  }
  return groups;
}

function extractCostumes(rsc) {
  const cSplit = rsc.split('"Costumes"')[1];
  if (!cSplit) return [];
  const cBlock = cSplit.split('"Art"')[0].split('"More ')[0];
  const costumes = [];
  for (const m of cBlock.matchAll(/"h3",null,\{"className":"text-lg font-bold text-text","children":"([^"]+)"/g)) {
    const label = decodeHtmlEntities(m[1]);
    if (label && !costumes.includes(label)) {
      costumes.push(label);
    }
  }
  if (costumes.length === 0) {
    for (const m of cBlock.matchAll(/"text-(?:lg|xl) font-bold text-text","children":"([^"]+)"/g)) {
      const label = decodeHtmlEntities(m[1]);
      if (label && label !== 'All Attributes +10%' && !costumes.includes(label)) {
        costumes.push(label);
      }
    }
  }
  return costumes;
}

function parseCharacterPage(slug, html, tierMap) {
  const rsc = extractRscStream(html);
  const name = decodeHtmlEntities(html.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1] || '');
  const metaDesc = decodeHtmlEntities(
    html.match(/<meta name="description" content="([^"]+)"/)?.[1] || ''
  );

  let rawRarity = extractDdValue(rsc, 'Rarity');
  if (!rawRarity) {
    const m = metaDesc.match(/an?\s+(MR|UR|SSR|SR|R)(?:-rank)?\s+/);
    rawRarity = m ? m[1] : '';
  }
  const rarity = RARITY_MAP[rawRarity] || 'SSR';
  const baseRarity = RARITY_MAP[rawRarity] ? rawRarity : 'SSR';

  let rawFaction = extractDdValue(rsc, 'Faction');
  if (!rawFaction) {
    const m = metaDesc.match(/Faction:\s*([A-Za-z ]+)/);
    rawFaction = m ? m[1].trim() : '';
  }
  const faction = FACTION_MAP[rawFaction] || 'Special / Other';

  let rawElement = extractDdValue(rsc, 'Element');
  if (!VALID_ELEMENTS.has(rawElement)) {
    const m = metaDesc.match(/\b(Fire|Thunder|Wind|Water|Earth)\b/);
    rawElement = m ? m[1] : '';
  }
  const element = VALID_ELEMENTS.has(rawElement) ? rawElement : undefined;

  let rawClass = extractDdValue(rsc, 'Class');
  if (!rawClass) {
    const m = metaDesc.match(/\b(DPS|Tank|Support|Healing|Control)\b/);
    rawClass = m ? m[1] : 'DPS';
  }

  const subRole = extractRoleOrTactics(rsc, 'Role');
  const tactics = extractRoleOrTactics(rsc, 'Tactics');
  const combatTag = [subRole, tactics].filter(Boolean).join(' · ') || rawClass;

  const activeSkillIdx = rsc.indexOf('"type":"Active skill"');
  const activeSkillSnippet = activeSkillIdx >= 0 ? rsc.slice(Math.max(0, activeSkillIdx - 500), activeSkillIdx) : '';
  const role = mapRole(rawClass, combatTag, activeSkillSnippet);

  const exclusiveArm = extractArmInfo(rsc, baseRarity);
  const bondPartners = extractBonds(rsc, name);
  const synergyGroups = extractSynergies(rsc);
  const costumes = extractCostumes(rsc);

  let tier = tierMap.get(slug);
  if (!tier) {
    const tm = metaDesc.match(/ranked ([SABCD]) tier/);
    if (tm) tier = tm[1];
  }

  const entry = {
    id: `case-${slug}`,
    slug,
    name,
    rarity,
    faction,
    role,
    class_en: rawClass,
    combat_tag: combatTag,
    exclusive_arm: exclusiveArm,
    bond_partners: bondPartners,
    leisure_group_ids: synergyGroups.map((g) => `org-${slugify(g.name)}`),
    costumes,
  };
  if (element) entry.element = element;
  if (tier) entry.tier = tier;
  if (COLLAB_TAGS[slug]) entry.collab_tag = COLLAB_TAGS[slug];

  return { entry, synergyGroups };
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function runWorker() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runWorker));
  return results;
}

async function main() {
  console.log('Fetching Echocalypse character index and tier list from gacha.gg...');
  const [charsHtml, tierHtml] = await Promise.all([
    fetchText(`${BASE_URL}/echocalypse/characters`),
    fetchText(`${BASE_URL}/echocalypse/tier-list`).catch(() => ''),
  ]);

  const slugs = [
    ...new Set(
      [...charsHtml.matchAll(/\/echocalypse\/characters\/([a-z0-9-]+)/g)].map((m) => m[1])
    ),
  ];

  console.log(`Found ${slugs.length} unique character slugs.`);
  if (slugs.length < 170) {
    throw new Error(`Expected >= 170 playable Cases, found only ${slugs.length}`);
  }

  const tierMap = tierHtml ? parseTierMap(tierHtml) : new Map();

  let doneCount = 0;
  const parsedResults = await mapWithConcurrency(slugs, CONCURRENCY, async (slug) => {
    const html = await fetchText(`${BASE_URL}/echocalypse/characters/${slug}`);
    const parsed = parseCharacterPage(slug, html, tierMap);
    doneCount += 1;
    if (doneCount % 25 === 0 || doneCount === slugs.length) {
      console.log(`  Parsed ${doneCount}/${slugs.length} Cases...`);
    }
    return parsed;
  });

  const cases = [];
  const factionById = new Map();
  const groupMap = new Map();
  const missingNames = [];
  const missingArms = [];

  for (const { entry, synergyGroups } of parsedResults) {
    if (!entry.name) missingNames.push(entry.slug);
    if (!entry.exclusive_arm?.name) missingArms.push(`${entry.slug} (${entry.name})`);
    cases.push(entry);
    factionById.set(entry.id, entry.faction);

    for (const g of synergyGroups) {
      const gid = `org-${slugify(g.name)}`;
      const existing = groupMap.get(gid) || {
        id: gid,
        name: g.name,
        description: g.description || '',
        memberMap: new Map(),
      };
      if (!existing.description && g.description) {
        existing.description = g.description;
      }
      for (const m of g.members) {
        existing.memberMap.set(`case-${m.slug}`, m.name);
      }
      existing.memberMap.set(entry.id, entry.name);
      groupMap.set(gid, existing);
    }
  }

  if (missingNames.length > 0) {
    throw new Error(`Missing character names for: ${missingNames.join(', ')}`);
  }
  if (missingArms.length > 0) {
    throw new Error(`Missing Exclusive Vibration Arms for: ${missingArms.join(', ')}`);
  }

  // Sort cases by rarity then name
  cases.sort((a, b) => {
    const ro = (RARITY_ORDER[a.rarity] ?? 99) - (RARITY_ORDER[b.rarity] ?? 99);
    if (ro !== 0) return ro;
    return a.name.localeCompare(b.name);
  });

  // Finalize Leisure Center Organizational Chart groups
  const leisureGroups = [...groupMap.values()].map((g) => {
    const memberIds = [...g.memberMap.keys()];
    const memberNames = memberIds.map((id) => g.memberMap.get(id));
    const factionCounts = new Map();
    for (const mid of memberIds) {
      const f = factionById.get(mid) || 'Special / Other';
      factionCounts.set(f, (factionCounts.get(f) || 0) + 1);
    }
    let primaryFaction = 'Special / Other';
    let bestCount = -1;
    for (const [f, cnt] of factionCounts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        primaryFaction = f;
      }
    }
    return {
      id: g.id,
      name: g.name,
      faction: primaryFaction,
      description: g.description,
      member_ids: memberIds,
      member_names: memberNames,
    };
  });

  leisureGroups.sort((a, b) => {
    const fo = a.faction.localeCompare(b.faction);
    if (fo !== 0) return fo;
    return a.name.localeCompare(b.name);
  });

  const rarityCounts = { MR: 0, UR: 0, SSR: 0, SR: 0, R: 0 };
  for (const c of cases) {
    if (c.rarity === 'MR / Witch') rarityCounts.MR += 1;
    else if (c.rarity === 'UR' || c.rarity === 'Anniversary Edition UR') rarityCounts.UR += 1;
    else if (c.rarity === 'SSR') rarityCounts.SSR += 1;
    else if (c.rarity === 'SR') rarityCounts.SR += 1;
    else if (c.rarity === 'R') rarityCounts.R += 1;
  }

  const catalog = {
    schema_version: '1.0.0',
    last_updated: new Date().toISOString(),
    source_url: `${BASE_URL}/echocalypse/characters`,
    total_cases: cases.length,
    rarity_counts: rarityCounts,
    cases,
    leisure_groups: leisureGroups,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

  const sizeKb = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);
  console.log(`\nSaved ${OUTPUT_PATH} (${sizeKb} KB)`);
  console.log('Rarity counts:', rarityCounts);
  console.log(`Leisure Center Organization Groups: ${leisureGroups.length}`);
  console.log('MR with element:', cases.filter((c) => c.rarity === 'MR / Witch' && c.element).length);
  console.log('Cases with Prototype SR Arm:', cases.filter((c) => c.exclusive_arm.prototype_name).length);
  console.log('Cases with costumes:', cases.filter((c) => c.costumes.length > 0).length);
}

main().catch((err) => {
  console.error('[CATALOG BUILD FAILED]', err);
  process.exit(1);
});
