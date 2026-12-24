import { ROLE_NAME } from '@/lib/labels';
import { routeRoleLabel } from '@/lib/routeTypes';
import { topicOf } from '@/lib/topicTypes';
import { CHAINS } from './ladder';

/** The rows apart by system (camp, ICT, infosec), the ones that have any: each has roles of its own. */
export const bySystem = (rows) => CHAINS
  .map(({ id, label }) => ({ id, label, rows: rows.filter((row) => (topicOf(row.booking_type_id) ?? 'camp') === id) }))
  .filter((system) => system.rows.length);

/**
 * The people of one side ('above' / 'below') as a table: a column per role name, in the order of the chain, and a row per
 * domain. A role the domain does not have is missing from its `people`; one that nobody holds is an empty list there.
 */
export function chainTable(rows, side) {
  const columns = new Map();
  const lines = [];
  for (const row of rows) {
    const people = {};
    row[side].forEach((level, index) => {
      const label = routeRoleLabel(level.role, row.booking_type_id) ?? ROLE_NAME[level.role] ?? level.role;
      people[label] = [...(people[label] ?? []), ...level.people];
      columns.set(label, Math.max(columns.get(label) ?? 0, index));
    });
    if (row[side].length) lines.push({ typeId: row.booking_type_id, people });
  }
  return { columns: [...columns].sort((a, b) => a[1] - b[1]).map(([label]) => label), lines };
}
