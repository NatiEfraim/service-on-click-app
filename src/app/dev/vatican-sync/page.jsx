import { VaticanSyncShowcase } from '@/features/org/VaticanSyncShowcase';

export default function VaticanSyncPreview() {
  if (process.env.NODE_ENV === 'production') return null;
  return <VaticanSyncShowcase />;
}
