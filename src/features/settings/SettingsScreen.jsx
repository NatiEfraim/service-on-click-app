'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { DomainBadge } from '@/components/booking/DomainBadge';
import { Tabs } from '@/components/ui/Controls';
import { Denied, EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { FadeIn } from '@/components/ui/FadeIn';
import { Icon } from '@/components/ui/Icon';
import { PageHead } from '@/components/ui/PageHead';
import { Select } from '@/components/ui/Select';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useLeaveGuard } from '@/lib/useLeaveGuard';
import { useSetSearchParams } from '@/lib/useSetSearchParams';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { settingsPermissions, settingsUnits } from '@/lib/unitPermissions';
import { useSession } from '@/providers/SessionProvider';
import { TABS } from './constants';
import { isTopicType } from '@/lib/topicTypes';
import { BarberDaysTab } from './BarberDaysTab';
import { DatesTab } from './DatesTab';
import { FormTab } from './FormTab';
import { OperationsTab } from './OperationsTab';
import { OptionsTab } from './OptionsTab';
import { domainTypeIds } from './domainTypes';
import { choiceFields } from './options';
import { isDatesReference } from './refs';
import { StatementTab } from './StatementTab';
import { TargetTab } from './TargetTab';
import { useSettingsQuery } from './useSettings';
import { toId } from './constants';
import './settings.css';

const BARBER_BOOKING_TYPE_ID = 5;

export function SettingsScreen() {
  const params = useParams();
  const search = useSearchParams();
  const setParams = useSetSearchParams();
  const { me, catalog, typeName, unitName } = useSession();
  const { offered, available, selected, several } = useUnitSelection();
  const router = useRouter();

  const unitId = toId(params.unitId);
  const bookingTypeId = toId(params.bookingTypeId);
  const query = useSettingsQuery(unitId, bookingTypeId, unitId > 0 && bookingTypeId > 0);

  const card = useRef(null);
  useFitToWindow(card, 180, query.isSuccess);

  const [unsaved, setUnsaved] = useState(false);
  const confirmLeave = useLeaveGuard(unsaved);

  const showStatement = false;
  const hidden = new Set(showStatement && (me.is_super_admin || me.is_admin) ? [] : ['statement']);
  const webForm = isTopicType(bookingTypeId);
  const permissions = settingsPermissions(me, unitId); // the roles in this unit; those held elsewhere open nothing here
  const ownsType = (me.route_owner_booking_types ?? []).map(Number).includes(bookingTypeId) && domainTypeIds(me, catalog, { id: unitId }).includes(bookingTypeId);
  const seesForm = webForm && (me.is_super_admin || ownsType);
  if (!seesForm) hidden.add('form');
  if (!webForm && !me.is_super_admin) hidden.add('options');
  if (webForm) hidden.add('target');
  const references = query.data?.system_references ?? [];
  const unset = Boolean(query.data) && !references.length && !(query.data.form_fields ?? []).length; // nothing was set up in this unit
  if (query.data) {
    const hasBlockingDates = typeof query.data.has_blocking_dates === 'boolean' ? query.data.has_blocking_dates : references.some(isDatesReference);
    if (!hasBlockingDates) hidden.add('dates');
    // a unit without rows keeps the tab, which then says so
    if (webForm && !references.some((reference) => !isDatesReference(reference))) hidden.add('refs');
    if (!choiceFields(query.data.form_fields ?? []).length) hidden.add('options');
  }
  const isCampCommander = me.is_super_admin || permissions.includes(`admin_${bookingTypeId}`);
  const isDomainCommander = isCampCommander || permissions.includes(`approver_${bookingTypeId}`)
    || (!isTopicType(bookingTypeId) && permissions.includes(`vice_approver_${bookingTypeId}`));
  if (!isCampCommander && !permissions.includes(`approver_${bookingTypeId}`)) hidden.add('target');
  if (!isDomainCommander) {
    hidden.add('refs');
    hidden.add('dates');
  }
  if (bookingTypeId !== BARBER_BOOKING_TYPE_ID) hidden.add('barber');
  const tabs = TABS.filter((candidate) => !hidden.has(candidate.id));
  const requested = search.get('tab');
  const tab = tabs.find((candidate) => candidate.id === requested)?.id ?? tabs[0]?.id ?? null;

  if (!unitId || !bookingTypeId) return <Denied>הכתובת אינה תקינה.</Denied>;
  if (query.data && !tabs.length && !unset) return <Denied>אין בתחום הזה הגדרות שפתוחות לך.</Denied>;

  const setTab = async (id) => {
    if (id !== tab && !(await confirmLeave())) return;
    setParams({ tab: id, field: null, day: null });
  };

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

  const ownUnit = me.user.unit_id === unitId;
  const settings = query.data;

  // one unit at a time: the others among the chosen ones that have this domain, and always the one on view
  const inUnit = (unit) => domainTypeIds(me, catalog, catalog.units.find((row) => row.id === unit.id) ?? unit).includes(bookingTypeId);
  const units = [...settingsUnits(me, offered).filter((unit) => unit.id !== unitId && inUnit(unit)), ...available.filter((unit) => unit.id === unitId)];
  const openUnit = async (id) => {
    if (id !== unitId && (await confirmLeave())) router.push(`/manage/settings/${id}/${bookingTypeId}${tab ? `?tab=${tab}` : ''}`);
  };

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
            {units.length > 1 ? (
              <Select autoWidth aria-label="יחידה" className="input" value={unitId} onChange={(event) => void openUnit(Number(event.target.value))} options={units} optionLabel={(unit) => unit.name} />
            ) : unitName(unitId)}
            {selected && !selected.includes(unitId) ? ' (לא בין היחידות שנבחרו בראש האתר)' : ''} ·{' '}
            <Link href={`/requests?view=open&types=${bookingTypeId}${several ? `&units=${unitId}` : ''}`}>{settings.open_count} קריאות פתוחות</Link>.
          </>
        }
      />
      <section ref={card} className="card st-tabs-card st-fit-card" aria-label={`הגדרות ${name}`}>
        {tabs.length ? <Tabs tabs={tabs} value={tab} onChange={setTab} label="הגדרות התחום" /> : null}
        <div className="st-panel st-panel-scroll" role="tabpanel" aria-label={tabs.find((candidate) => candidate.id === tab)?.label}>
          <FadeIn key={`${unitId}-${tab}`} rise={false} dir="rtl">
          {tab ? null : <EmptyState title="התחום הזה עדיין לא הוגדר ביחידה">אין בו טופס או הגדרות להצגה.</EmptyState>}
          {tab === 'form' && seesForm ? <FormTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} /> : null}
          {tab === 'target' ? <TargetTab bookingTypeId={bookingTypeId} ownUnit={ownUnit} /> : null}
          {tab === 'refs' ? <OperationsTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} onDirtyChange={setUnsaved} /> : null}
          {tab === 'dates' ? <DatesTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} homeUnit={ownUnit || Boolean(me.is_super_admin)} onDirtyChange={setUnsaved} /> : null}
          {tab === 'barber' ? <BarberDaysTab unitId={unitId} /> : null}
          {tab === 'options' ? <OptionsTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} /> : null}
          {tab === 'statement' ? <StatementTab unitId={unitId} bookingTypeId={bookingTypeId} settings={settings} /> : null}
        </FadeIn></div>
      </section>
    </>
  );
}
