import { Chip } from '@/components/ui/Chips';

export function DepartmentChip({ booking }) {
  const label = booking?.department_label;
  if (!label) return null;
  return <Chip tone="acc" title={'רמ"ד תו"ב שנבחר בבקשה'}>{label}</Chip>;
}
