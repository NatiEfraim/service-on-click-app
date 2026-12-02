'use client';

export function CountBadge({ count, label }) {
  if (!count) return null;
  return (
    <span key={count} className="count-badge" aria-label={label ?? String(count)} role="img">
      {count > 99 ? '99+' : count}
    </span>
  );
}
