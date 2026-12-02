import { topicStatusLabel } from '@/lib/topicTypes';
import { sourceTag, statusTone } from '@/lib/labels';

export function Chip({ tone = '', children, title }) {
  return (
    <span className={`chip ${tone}`.trim()} data-tip={title}>
      {children}
    </span>
  );
}

export function StatusChip({ statusId, label, bookingTypeId }) {
  return <Chip tone={statusTone(statusId)}>{topicStatusLabel(statusId, bookingTypeId) ?? label}</Chip>;
}

export function NeedsDecision() {
  return <Chip tone="bad">נדרשת הכרעה</Chip>;
}

export function SourceTag({ source }) {
  const tag = sourceTag(source);
  return tag ? <span className={`tag ${tag.tone}`}>{tag.label}</span> : null;
}
