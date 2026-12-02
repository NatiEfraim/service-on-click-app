'use client';

import { Denied } from '@/components/ui/Feedback';

import { canOpenDomains } from '@/lib/nav';
import { useSession } from '@/providers/SessionProvider';

export function Guard({ capability, superAdmin = false, domains = false, children, message }) {
  const { can, me } = useSession();
  if (capability && !can(capability)) return <Denied>{message}</Denied>;
  if (superAdmin && !me.is_super_admin) return <Denied>{message}</Denied>;
  if (domains && !canOpenDomains(me)) return <Denied>{message}</Denied>;
  return <>{children}</>;
}
