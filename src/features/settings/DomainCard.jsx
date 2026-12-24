'use client';

import Link from 'next/link';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Button } from '@/components/ui/Button';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { domainColor } from '@/lib/labels';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { administersForm } from '@/lib/unitPermissions';
import { useSession } from '@/providers/SessionProvider';
import { campCommanders, stationsForType } from './stations';
import { isTopicType } from '@/lib/topicTypes';
import { useSettingsQuery } from './useSettings';

const MAX_NAMES = 2;

function ShortNames({ names }) {
  const shown = names.slice(0, MAX_NAMES);
  const rest = names.slice(MAX_NAMES);
  return (
    <>
      {shown.join(', ')}
      {rest.length ? (
        <>
          {' '}
          <span className="more-names" tabIndex={0} data-tip={rest.join('\n')} aria-label={`ועוד ${rest.length}: ${rest.join(', ')}`}>
            +{rest.length}
          </span>
        </>
      ) : null}
    </>
  );
}

export function DomainCard({ unitId, departmentId = null, bookingTypeId, index }) {
  const { catalog, typeName, me } = useSession();
  const { several } = useUnitSelection();
  const query = useSettingsQuery(unitId, bookingTypeId, true, departmentId);
  const name = typeName(bookingTypeId);
  const administersChoices = administersForm(me, unitId, bookingTypeId);

  const managers = query.data?.managers ?? [];
  const admins = campCommanders(managers);
  const stations = stationsForType(bookingTypeId, catalog, managers);
  const topicHandler = isTopicType(bookingTypeId);

  return (
    <section className="card dcard dcard-link" style={{ '--dc': domainColor(bookingTypeId), animationDelay: `${index * 40}ms` }} aria-label={name}>
      <div className="card-head">
        <DomainBadge bookingTypeId={bookingTypeId} />
        <div>
          <h2>{name}</h2>
          {topicHandler ? null : query.data ? (
            <span className="hint">
              {admins.length ? <>מפקד מחנה: <ShortNames names={admins} /></> : 'לא שובץ מפקד מחנה'}
            </span>
          ) : query.isPending && !topicHandler ? (
            <span className="hint"><span className="skel st-skel-inline" style={{ width: 150 }} /></span>
          ) : null}
        </div>
        {query.data ? (
          <span className="tools">
            {administersChoices && topicHandler ? (
              <Link className="btn sm ghost" href={`/manage/choices/${unitId}/${bookingTypeId}`}>
                ניהול בחירות
              </Link>
            ) : null}
            <Link className="btn sm ghost" href={`/requests?view=open&types=${bookingTypeId}${several ? `&units=${unitId}` : ''}${departmentId ? `&departments=${departmentId}` : ''}`}>
              {query.data.open_count} פתוחות
            </Link>
          </span>
        ) : null}
      </div>

      <SmoothSize className="st-card-body">
        {query.isPending ? (
          <ol className="st-lines" role="status" aria-label="טוען">
            {stations.map((station, i) => (
              <li key={station.id}>
                <span className="pt" aria-hidden="true" />
                <b>{station.label}</b>
                <span className="skel st-skel-inline" style={{ width: `${70 - i * 12}%` }} />
              </li>
            ))}
          </ol>
        ) : query.isError ? (
          <div className="st-card-msg">
            לא ניתן לטעון את התחום.
            <Button size="sm" onClick={() => void query.refetch()}>
              נסו שוב
            </Button>
          </div>
        ) : (
          <ol className="st-lines" aria-label={`שלבי האישור ב${name}`}>
            {stations.map((station) => (
              <li key={station.id} className={station.people.length ? '' : 'none'}>
                <span className="pt" aria-hidden="true" />
                <b>{station.label}</b>
                <span className="names">
                  {station.people.length ? <ShortNames names={station.people} /> : 'לא שובץ בעל תפקיד'}
                </span>
              </li>
            ))}
          </ol>
        )}
      </SmoothSize>

      <Link className="dcard-go" href={`/manage/settings/${unitId}/${bookingTypeId}`} aria-label={`${me.is_super_admin ? 'הגדרות וטופס' : 'הגדרות'}: ${name}`} />
    </section>
  );
}
