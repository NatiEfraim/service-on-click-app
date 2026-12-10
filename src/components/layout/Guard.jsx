'use client';

import { ForbiddenPage } from '@/components/ui/StatusPage';
import { APP_NAME } from '@/lib/config';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { canOpenDomains } from '@/lib/nav';
import { userRoles } from '@/lib/userRoles';
import { useSession } from '@/providers/SessionProvider';

// The screen's tab title is set here, not in route metadata, so a user without access never sees the screen's name.
export function Guard({ title, capability, superAdmin = false, domains = false, children }) {
  const { can, me, unitName } = useSession();
  const allowed = !(capability && !can(capability)) && !(superAdmin && !me.is_super_admin) && !(domains && !canOpenDomains(me));
  useDocumentTitle(allowed && title ? `${title} · ${APP_NAME}` : null);
  if (allowed) return <>{children}</>;
  // in-frame 403: the session is known, so the role and unit rows are real (ForbiddenPage sets the "no access" title)
  return <ForbiddenPage roleLabel={userRoles(me)[0]?.label} unitLabel={me.user?.unit_id != null ? unitName(me.user.unit_id) : null} />;
}
