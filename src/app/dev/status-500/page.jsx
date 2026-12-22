import { notFound } from 'next/navigation';
import OfflineStatusPage from '@/components/ui/status/OfflineStatusPage';

export default function Status500Preview() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <OfflineStatusPage brandHref={null} />;
}
