'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Tabs } from '@/components/ui/Controls';
import { Denied, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { PageHead } from '@/components/ui/PageHead';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useSetSearchParams } from '@/lib/useSetSearchParams';
import { useSession } from '@/providers/SessionProvider';
import { TABS } from './constants';
import { isTopicType } from '@/lib/topicTypes';
import { BarberDaysTab } from './BarberDaysTab';
import { DatesTab } from './DatesTab';
import { FormTab } from './FormTab';
import { OperationsTab } from './OperationsTab';
import { OptionsTab } from './OptionsTab';
import { choiceFields } from './options';
import { isDatesReference } from './refs';
import { StatementTab } from './StatementTab';
import { TargetTab } from './TargetTab';
import { useSettingsQuery } from './useSettings';
import './settings.css';

/** The barber domain (booking_types.id). */
const BARBER_BOOKING_TYPE_ID = 5;

const toId = (raw) => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : 0;
};

/** Settings of one domain in one unit; the tab lives in the URL (`?tab=`). Read-only where the server forbids edits. */
export function SettingsScreen() {
  const params = useParams();
  const search = useSearchParams();
  const setParams = useSetSearchParams();
  const { me, typeName, unitName } = useSession();

  const unitId = toId(params.unitId);
  const bookingTypeId = toId(params.bookingTypeId);
  const query = useSettingsQuery(unitId, bookingTypeId, unitId > 0 && bookingTypeId > 0);

  const card = useRef(null);
  useFitToWindow(card, 180, query.isSuccess);

  // Keep the statement tab hidden until it is needed again.
  const showStatement = false;
  const hidden = new Set(showStatement && (me.is_super_admin || me.is_admin) ? [] : ['statement']);
  // ביטחון מידע / תקשוב forms live on the website only (not in the mobile app), so the system admin edits them here:
  // the whole form (fields, their order, types and choice lists) and its choice options; the owner of a route type (the
  // קצין ביטחון מידע, the מפקד תקשוב) reads the form's structure. Every other domain's form is the mobile app's, and stays
  // read-only until mobile synchronization is available.
  const webForm = isTopicType(bookingTypeId);
  const ownsType = (me.route_owner_booking_types ?? []).map(Number).includes(bookingTypeId);
  const seesForm = webForm && (me.is_super_admin || ownsType);
  if (!seesForm) hidden.add('form');
  if (!webForm) hidden.add('options');
  // these requests have no handling target (one role handles them; there is no approval route to time)
  if (webForm) hidden.add('target');
  // as in the mobile app, a domain shows only the settings it has: no blocked dates (equipment, construction),
  // no choice fields (barber) or no operations settings means no tab for them
  if (query.data) {
    const references = query.data.system_references ?? [];
    // the server says so (has_blocking_dates); a server without the flag yet: whether a blocked-dates setting exists
    const hasBlockingDates = typeof query.data.has_blocking_dates === 'boolean' ? query.data.has_blocking_dates : references.some(isDatesReference);
    if (!hasBlockingDates) hidden.add('dates');
    if (!references.some((reference) => !isDatesReference(reference))) hidden.add('refs');
    if (!choiceFields(query.data.form_fields ?? []).length) hidden.add('options');
  }
  // who sees what: the handling target is the camp commander's alone; the operations settings and the blocked dates the
  // domain commander's and the camp commander's (the super admin sees everything)
  const isCampCommander = me.is_super_admin || me.permissions.includes(`admin_${bookingTypeId}`);
  const isDomainCommander = isCampCommander || me.permissions.includes(`approver_${bookingTypeId}`);
  if (!isCampCommander) hidden.add('target');
  if (!isDomainCommander) {
    hidden.add('refs');
    hidden.add('dates');
  }
  // the barber's days and appointments (view only), as in the app's barber screens
  if (bookingTypeId !== BARBER_BOOKING_TYPE_ID) hidden.add('barber');
  const tabs = TABS.filter((candidate) => !hidden.has(candidate.id));
  const requested = search.get('tab');
  const tab = tabs.find((candidate) => candidate.id === requested)?.id ?? tabs[0]?.id ?? null;

  if (!unitId || !bookingTypeId) return <Denied>הכתובת אינה תקינה.</Denied>;
  if (query.data && !tabs.length) return <Denied>אין בתחום הזה הגדרות שפתוחות לך.</Denied>;

  const setTab = (id) => setParams({ tab: id, field: null, day: null });

  const name = typeName(bookingTypeId);
  const back = (
    <Link href={`/manage/domains?unit=${unitId}`} className="btn sm ghost back">
      <Icon name="right" />
      חזרה לתחומי שירות
    </Link>
  );

  if (query.isPending) {
    return (
      <>
        <PageHead back={back} title={<span className="st-title"><DomainBadge bookingTypeId={bookingTypeId} />{name}</span>} />
        <Loading rows={8} />
      </>
    );
  }
  if (query.isError) {
    return (
      <>
        <PageHead back={back} title={<span className="st-title"><DomainBadge bookingTypeId={bookingTypeId} />{name}</span>} />
        <ErrorNotice error={query.error} title="לא ניתן לפתוח את ההגדרות." onRetry={query.error && 'denied' in query.error && query.error.denied ? undefined : () => void query.refetch()} />
      </>
    );
  }

  const settings = query.data;
  const ownUnit = me.user.unit_id === unitId;

  return (
    <>
      <PageHead
        back={back}
        title={
          <span className="st-title">
            <DomainBadge bookingTypeId={bookingTypeId} />
            {name}
          </span>
        }
        sub={
          <>
            {unitName(unitId)} ·{' '}
            <Link href={`/requests?view=open&types=${bookingTypeId}${me.is_super_admin ? `&units=${unitId}` : ''}`}>{settings.open_count} קריאות פתוחות</Link>.
          </>
        }
      />
      <section ref={card} className="card st-tabs-card st-fit-card" aria-label={`הגדרות ${name}`}>
        <Tabs tabs={tabs} value={tab} onChange={setTab} label="הגדרות התחום" />
        <div className="st-panel st-panel-scroll" role="tabpanel" aria-label={tabs.find((candidate) => candidate.id === tab)?.label}>
          <div dir="rtl">
          {tab === 'form' && seesForm ? <FormTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} /> : null}
          {tab === 'target' ? <TargetTab bookingTypeId={bookingTypeId} /> : null}
          {tab === 'refs' ? <OperationsTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} ownUnit={ownUnit} /> : null}
          {tab === 'dates' ? <DatesTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} ownUnit={ownUnit} ownUnitId={me.user.unit_id} typeName={name} /> : null}
          {tab === 'barber' ? <BarberDaysTab /> : null}
          {tab === 'options' ? <OptionsTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} editable={webForm && me.is_super_admin} /> : null}
          {tab === 'statement' ? <StatementTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} /> : null}
        </div></div>
      </section>
    </>
  );
}
