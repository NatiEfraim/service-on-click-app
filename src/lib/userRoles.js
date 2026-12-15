import { ROLE_NAME } from '@/lib/labels';

const RANK = [
  'super_admin',
  'admin',
  'admin_ict',
  'admin_infosec',
  'infosec_officer',
  'approver',
  'transportation_control_officer',
  'out_unit_food_control_officer',
  'in_unit_food_control_officer',
  'vice_approver',
  'ict_handler',
  'interview_coordinator',
  'department_security_officer',
];

const PERMISSION = /^(.+)_(\d+)$/;

export function userRoles(me) {
  if (me.is_super_admin) return [{ label: ROLE_NAME.super_admin, typeIds: [] }];
  const byLabel = new Map();
  const add = (role, typeId) => {
    if (role === 'user' || !ROLE_NAME[role]) return;
    const label = ROLE_NAME[role];
    const rank = RANK.includes(role) ? RANK.indexOf(role) : RANK.length;
    const entry = byLabel.get(label) ?? { label, rank, typeIds: [] };
    entry.rank = Math.min(entry.rank, rank);
    if (typeId != null && !entry.typeIds.includes(typeId)) entry.typeIds.push(typeId);
    byLabel.set(label, entry);
  };
  // /me retains the real account's roles while permissions reflect the borrowed view.
  if (!me.view_as) for (const role of me.roles ?? []) add(role, null);
  for (const permission of me.permissions ?? []) {
    const match = PERMISSION.exec(permission);
    if (match && ROLE_NAME[match[1]]) add(match[1], Number(match[2]));
  }
  return [...byLabel.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ label, typeIds }) => ({ label, typeIds: typeIds.sort((a, b) => a - b) }));
}
