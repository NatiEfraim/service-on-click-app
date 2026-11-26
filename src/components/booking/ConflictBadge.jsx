import { Icon } from '@/components/ui/Icon';

/** The red warning square of a booking whose status needs a decision (sync conflict); `size` in px, a slow pulsing ring by default. */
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
