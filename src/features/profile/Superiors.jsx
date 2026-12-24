'use client';

import { useQuery } from '@tanstack/react-query';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { insightsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useSession } from '@/providers/SessionProvider';
import { bySystem, chainTable } from './chain';

function People({ people }) {
  if (!people) return <span className="muted" aria-label="אין תפקיד כזה בתחום">–</span>;
  if (!people.length) return <span className="muted">לא הוגדר</span>;
  return <span className="profile-chain-names">{people.map((person) => <Chip key={person.uuid}>{person.full_name}</Chip>)}</span>;
}

function ChainSection({ title, rows, side }) {
  const { typeName } = useSession();
  const { columns, lines } = chainTable(rows, side);
  if (!lines.length) return null;
  return (
    <section className="profile-chain">
      <h3>{title}</h3>
      <DataTable
        label={title}
        rows={lines}
        rowKey={(line) => line.typeId}
        columns={[
          { id: 'type', header: 'תחום', cell: (line) => <span className="profile-chain-type"><DomainBadge bookingTypeId={line.typeId} size="sm" />{typeName(line.typeId)}</span> },
          ...columns.map((label) => ({ id: label, header: label, cell: (line) => <People people={line.people[label]} /> })),
        ]}
      />
    </section>
  );
}

/** For the super admin: everyone with a role in the picked unit, a table per system. */
export function UnitStaff({ unitId, unitName }) {
  const query = useQuery({ queryKey: keys.superiors(unitId), queryFn: ({ signal }) => insightsApi.superiors(signal, unitId), staleTime: 5 * 60_000 });
  const title = `בעלי התפקידים ב${unitName}`;
  if (query.isError) return <ErrorNotice error={query.error} onRetry={query.refetch} title="לא ניתן לטעון את בעלי התפקידים." />;
  if (query.isPending) return <Loading rows={4} />;
  if (!query.data.length) return <EmptyState title={`${unitName}: אין תחומים ביחידה זו`} />;
  return bySystem(query.data).map(({ id, label, rows }) => <ChainSection key={id} title={`${title}: ${label}`} rows={rows} side="below" />);
}

/** Who works above and below the person in one unit, in the domains where they hold a role. */
export function Superiors({ unitId }) {
  const query = useQuery({ queryKey: keys.superiors(), queryFn: ({ signal }) => insightsApi.superiors(signal), staleTime: 5 * 60_000, retry: false });
  const rows = (query.data ?? []).filter((row) => row.unit_id === unitId);
  return (
    <>
      <ChainSection title="המפקדים שמעליך" rows={rows} side="above" />
      <ChainSection title="בעלי התפקידים שמתחתיך" rows={rows} side="below" />
    </>
  );
}
