'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { MultiDatePicker } from '@/components/ui/DateRangePicker';
import { Icon } from '@/components/ui/Icon';
import { EmptyState, Notice } from '@/components/ui/Feedback';
import { settingsApi } from '@/lib/api/endpoints';
import { EASE_OUT, RESIZE_MS, prefersReducedMotion } from '@/lib/motion';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import { dayError, fmtDay, normalizeDays, sameDays } from './dates';
import { isDatesReference } from './refs';
import { useReloadSettings } from './useSettings';

/** homeUnit: whether the person belongs to this unit, or is a super admin. The dates block every unit, so a role held only here never opens them. */
export function DatesTab({ settings, unitId, bookingTypeId, homeUnit, onDirtyChange }) {
  const reference = settings.system_references.find(isDatesReference);
  const canEdit = reference?.can_edit ?? settings.can_edit_restriction_dates ?? ((settings.can_edit_references ?? true) && homeUnit);
  // closed to someone who may change the unit's other settings: because the dates are everyone's
  const shared = settings.can_edit_references ?? !homeUnit;
  return reference ? (
    <DateList key={reference.id} reference={reference} unitId={unitId} bookingTypeId={bookingTypeId} canEdit={canEdit} shared={shared} onDirtyChange={onDirtyChange} />
  ) : <EmptyState title="עדיין אין הגדרת תאריכים חסומים ביחידה הזו" />;
}

function DateList({ reference, unitId, bookingTypeId, canEdit, shared, onDirtyChange }) {
  const [draft, setDraft] = useState(null);
  const [picked, setPicked] = useState([]);
  const [leaving, setLeaving] = useState([]);
  const listRef = useRef(null);
  const previousPositions = useRef(null);
  const movements = useRef(new WeakMap());

  useLayoutEffect(() => {
    const positions = previousPositions.current;
    previousPositions.current = null;
    if (!positions) return;

    for (const [tag, before] of positions) {
      if (!tag.isConnected) continue;
      movements.current.get(tag)?.cancel();
      const after = tag.getBoundingClientRect();
      const x = before.left - after.left;
      const y = before.top - after.top;
      if (x || y) {
        movements.current.set(tag, tag.animate(
          [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }],
          { duration: RESIZE_MS, easing: EASE_OUT },
        ));
      }
    }
  }, [leaving]);

  function finishRemoval(day) {
    if (!prefersReducedMotion()) {
      const tags = Array.from(listRef.current.querySelectorAll('.st-day:not([data-closing])'));
      previousPositions.current = tags.map((tag) => [tag, tag.getBoundingClientRect()]);
    }
    setLeaving((current) => current.filter((value) => value !== day));
  }
  const days = normalizeDays((reference.value.dates ?? []).filter((day) => typeof day === 'string').map((day) => day.slice(0, 10)));
  const selected = draft ?? days;
  const visible = normalizeDays([...selected, ...leaving]);
  const pending = picked.filter((day) => !dayError(day, selected));
  const confirm = useConfirm();
  const reload = useReloadSettings(unitId, bookingTypeId, true);
  const save = useSaveMutation({
    mutationFn: async (dates) => {
      const { data: impact } = await settingsApi.restrictionImpact(reference.id, dates);
      if (impact.new_dates.length) {
        const ok = await confirm({
          title: 'חסימת תאריכים',
          body: impact.affected_count
            ? `חסימת התאריכים תבטל ${impact.affected_count} קריאות קיימות. לשמור את השינויים?`
            : 'התאריכים ייחסמו להזמנות חדשות. לשמור את השינויים?',
          confirmLabel: 'שמירת החסימה',
        });
        if (!ok) return false;
      }
      await settingsApi.saveSystemReferences(unitId, bookingTypeId, { [reference.id]: { dates } });
      return true;
    },
    success: (saved) => saved ? 'התאריכים החסומים עודכנו' : null,
    reload,
    onSaved: (saved) => { if (saved) setDraft(null); },
  });

  const unsaved = canEdit && !save.isPending && (picked.length > 0 || !sameDays(days, selected));
  useEffect(() => {
    onDirtyChange?.(unsaved);
  }, [unsaved, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  function add(event) {
    event.preventDefault();
    setDraft(normalizeDays([...selected, ...pending]));
    setPicked([]);
  }

  return (
    <div className="st-panel-body">
      <Notice>ניהול תאריכים חסומים מתבצע באתר. התאריכים שנשמרו מועברים לאפליקציה בסנכרון.</Notice>
      {canEdit ? null : (
        <Notice>
          {shared
            ? 'לצפייה בלבד. התאריכים חלים על כל היחידות. משנים אותם מנהל היחידה או מנהל מערכת.'
            : 'לצפייה בלבד. את התאריכים משנים מפקד המחנה, המאשר ומאשר המשנה של התחום.'}
        </Notice>
      )}
      {awaitsExport(reference.is_exported) ? <div><PendingExportTag /></div> : null}
      {canEdit && (
        <form className="st-days" onSubmit={add}>
          <MultiDatePicker label="תאריכים לחסימה" placeholder="בחירת תאריכים" value={pending} onChange={setPicked}
            isDateDisabled={(day) => save.isPending || Boolean(dayError(day, selected))} />
          <Button type="submit" disabled={!pending.length || save.isPending}>הוספת תאריכים</Button>
          <Button variant="primary" disabled={pending.length > 0 || sameDays(days, selected)} loading={save.isPending}
            onClick={() => save.mutate(selected)}>שמירת שינויים</Button>
        </form>
      )}
      <div ref={listRef} className="st-days" role="list" aria-label="תאריכים חסומים">
        {visible.length ? visible.map((day) => {
          const closing = !selected.includes(day);
          return (
            <span key={day} role="listitem" className="st-day" data-closing={closing || undefined}
              aria-hidden={closing || undefined}
              onAnimationEnd={(event) => {
                if (event.target === event.currentTarget && event.animationName === 'st-day-out') {
                  finishRemoval(day);
                }
              }}>
              <Chip tone="acc">{fmtDay(day)}</Chip>
              {canEdit && <button type="button" disabled={closing || save.isPending}
                aria-label={`הסרת חסימה ל-${fmtDay(day)}`}
                onClick={() => {
                  setLeaving((current) => [...current, day]);
                  setDraft((current) => (current ?? days).filter((value) => value !== day));
                }}><Icon name="x" /></button>}
            </span>
          );
        }) : <span className="muted st-days-empty">אין תאריכים חסומים</span>}
      </div>
    </div>
  );
}
