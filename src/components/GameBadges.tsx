import type { CaseRarity, GlobalFaction } from '../types/schemas';
import styles from './GameBadges.module.css';

export function RarityBadge({ rarity }: { rarity: CaseRarity }) {
  let cls = styles.raritySR;
  let shortLabel: string = rarity;

  if (rarity === 'MR / Witch') {
    cls = styles.rarityMR;
    shortLabel = 'MR · WITCH';
  } else if (rarity === 'Anniversary Edition UR') {
    cls = styles.rarityUR;
    shortLabel = 'ANNIV UR';
  } else if (rarity === 'UR') {
    cls = styles.rarityUR;
    shortLabel = 'UR';
  } else if (rarity === 'SSR') {
    cls = styles.raritySSR;
    shortLabel = 'SSR';
  }

  return <span className={`${styles.rarityBadge} ${cls}`}>{shortLabel}</span>;
}

const FACTION_COLOR: Record<GlobalFaction, string> = {
  'Bifrost Industries': 'var(--faction-bifrost)',
  'Augustine Empire': 'var(--faction-augustine)',
  'Nebu Alliance': 'var(--faction-nebu)',
  Eastrise: 'var(--faction-eastrise)',
  'Special / Other': 'var(--text-muted)',
};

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
