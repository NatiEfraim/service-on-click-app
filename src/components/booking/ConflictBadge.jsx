import { Icon } from '@/components/ui/Icon';

export function ConflictBadge({ size = 46, pulse = true, title }) {
  return (
    <span
      className={`conflict-badge${pulse ? ' pulse' : ''}`}
      style={{ '--badge': `${size}px` }}
      data-tip={title}
      aria-hidden={title ? undefined : 'true'}
      aria-label={title}
      role={title ? 'img' : undefined}
    >
      <Icon name="alert" />
    </span>
  );
}
