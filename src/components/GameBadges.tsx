import {
  Crosshair,
  Droplets,
  Flame,
  HeartPulse,
  Mountain,
  Shield,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  CaseElement,
  CaseRarity,
  CaseRole,
  GlobalFaction,
} from '../types/schemas';
import styles from './GameBadges.module.css';

const FACTION_COLOR: Record<GlobalFaction, string> = {
  'Bifrost Industries': 'var(--faction-bifrost)',
  'Augustine Empire': 'var(--faction-augustine)',
  'Nebu Alliance': 'var(--faction-nebu)',
  Eastrise: 'var(--faction-eastrise)',
  'Special / Other': 'var(--text-muted)',
};

const ELEMENT_META: Record<
  CaseElement,
  { label: string; cls: string; icon: typeof Flame }
> = {
  Fire: { label: 'Fire · Hỏa', cls: 'elemFire', icon: Flame },
  Thunder: { label: 'Thunder · Lôi', cls: 'elemThunder', icon: Zap },
  Wind: { label: 'Wind · Phong', cls: 'elemWind', icon: Wind },
  Water: { label: 'Water · Thủy', cls: 'elemWater', icon: Droplets },
  Earth: { label: 'Earth · Địa', cls: 'elemEarth', icon: Mountain },
};

function shortRarityCode(rarity: CaseRarity): string {
  if (rarity === 'MR / Witch') return 'MR';
  if (rarity === 'Anniversary Edition UR') return 'A-UR';
  return rarity;
}

function getFrameClass(rarity: CaseRarity): string {
  if (rarity === 'MR / Witch') return styles.frameMR;
  if (rarity === 'Anniversary Edition UR' || rarity === 'UR')
    return styles.frameUR;
  if (rarity === 'SSR') return styles.frameSSR;
  if (rarity === 'SR') return styles.frameSR;
  return styles.frameR;
}

function RoleWatermark({ role }: { role?: CaseRole }) {
  const props = { size: 26, className: styles.avatarWatermark };
  switch (role) {
    case 'DPS Chủ lực':
      return <Crosshair {...props} />;
    case 'Sát thương đốt / DoT':
      return <Flame {...props} />;
    case 'Đỡ đòn / Tank':
      return <Shield {...props} />;
    case 'Hỗ trợ / Hồi nộ':
      return <Zap {...props} />;
    case 'Hồi phục / Khiên':
      return <HeartPulse {...props} />;
    default:
      return <Sparkles {...props} />;
  }
}

export function CaseAvatar({
  name,
  rarity = 'UR',
  faction = 'Special / Other',
  role,
  unowned = false,
  size = 'md',
}: {
  name: string;
  rarity?: CaseRarity;
  faction?: GlobalFaction;
  role?: CaseRole;
  unowned?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const clean = name.trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const monogram =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase() || '?';

  const sizeCls =
    size === 'sm' ? styles.avatarSm : size === 'lg' ? styles.avatarLg : '';

  return (
    <div
      className={`${styles.avatarFrame} ${getFrameClass(rarity)} ${sizeCls} ${unowned ? styles.frameUnowned : ''}`}
      aria-hidden="true"
    >
      <span
        className={styles.avatarFactionPip}
        style={{ background: FACTION_COLOR[faction] || 'var(--text-muted)' }}
      />
      <span className={styles.avatarMonogram}>{monogram}</span>
      <RoleWatermark role={role} />
      <span className={styles.avatarRarityCorner}>{shortRarityCode(rarity)}</span>
    </div>
  );
}

export function ElementBadge({ element }: { element?: CaseElement }) {
  if (!element) return null;
  const meta = ELEMENT_META[element];
  if (!meta) return null;
  const Icon = meta.icon;
  return (
    <span className={`${styles.elementBadge} ${styles[meta.cls]}`}>
      <Icon size={10} />
      {meta.label}
    </span>
  );
}

export function RarityBadge({ rarity }: { rarity: CaseRarity }) {
  let cls = styles.rarityR;
  let shortLabel: string = rarity;

  if (rarity === 'MR / Witch') {
    cls = styles.rarityMR;
    shortLabel = 'MR';
  } else if (rarity === 'Anniversary Edition UR') {
    cls = styles.rarityUR;
    shortLabel = 'Anniv UR';
  } else if (rarity === 'UR') {
    cls = styles.rarityUR;
    shortLabel = 'UR';
  } else if (rarity === 'SSR') {
    cls = styles.raritySSR;
    shortLabel = 'SSR';
  } else if (rarity === 'SR') {
    cls = styles.raritySR;
    shortLabel = 'SR';
  }

  return <span className={`${styles.rarityBadge} ${cls}`}>{shortLabel}</span>;
}

export function FactionBadge({ faction }: { faction: GlobalFaction }) {
  return (
    <span className={styles.factionBadge}>
      <span
        className={styles.factionDot}
        style={{ background: FACTION_COLOR[faction] || 'var(--text-muted)' }}
      />
      {faction}
    </span>
  );
}

export function StarBar({
  stars,
  maxStars = 7,
}: {
  stars: number;
  maxStars?: number;
}) {
  const safe = Math.max(0, Math.min(maxStars, stars));
  return (
    <span
      className={styles.starBar}
      aria-label={`${safe} trên ${maxStars} sao`}
      title={`Đột phá ${safe}★ / ${maxStars}★`}
    >
      {Array.from({ length: maxStars }, (_, idx) => (
        <span
          key={idx}
          className={idx < safe ? styles.starFilled : styles.starEmpty}
        >
          ★
        </span>
      ))}
    </span>
  );
}
