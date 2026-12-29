'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';

export function ClosedUnitHint({ text, action }) {
  const router = useRouter();
  return (
    <>
      <span>{text}</span>
      {action ? <Button size="sm" variant="primary" icon={action.icon} onClick={() => router.push(action.href)}>{action.label}</Button> : null}
    </>
  );
}
