import { useEffect, useState } from 'react';

export function CountdownTag({ endsAt }: { endsAt?: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  if (!endsAt) return null;
  const endMs = Date.parse(endsAt);
  if (Number.isNaN(endMs)) return null;

  const diff = endMs - now;
  if (diff <= 0) {
    return (
      <span
        className="mono-num"
        style={{
          fontSize: '0.75rem',
          padding: '2px 8px',
          borderRadius: '999px',
          background: 'rgba(255,255,255,0.06)',
          color: 'var(--text-muted)',
        }}
      >
        Đã kết thúc
      </span>
    );
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);

  return (
    <span
      className="mono-num"
      style={{
        fontSize: '0.75rem',
        fontWeight: 600,
        padding: '2px 8px',
        borderRadius: '999px',
        background:
          days <= 2 ? 'var(--accent-crimson-soft)' : 'var(--accent-amber-soft)',
        color: days <= 2 ? '#f68284' : 'var(--accent-amber)',
      }}
    >
      Còn {days}d {hours}h
    </span>
  );
}
