'use client';

import { ForbiddenPage } from '@/components/ui/StatusPage';
import { APP_NAME } from '@/lib/config';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { canOpenDomains } from '@/lib/nav';
import { userRoles } from '@/lib/userRoles';
import { useSession } from '@/providers/SessionProvider';

export function Guard({ title, capability, superAdmin = false, domains = false, children }) {
  const { can, me, unitName } = useSession();
  const allowed = !(capability && !can(capability)) && !(superAdmin && !me.is_super_admin) && !(domains && !canOpenDomains(me));
  useDocumentTitle(allowed && title ? `${title} · ${APP_NAME}` : null);
  if (allowed) return <>{children}</>;
  return <ForbiddenPage roleLabel={userRoles(me)[0]?.label} unitLabel={me.user?.unit_id != null ? unitName(me.user.unit_id) : null} />;
}
