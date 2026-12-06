'use client';

import { useId } from 'react';
import { CountBadge } from '@/components/ui/CountBadge';
import { Icon } from '@/components/ui/Icon';
import { topicOf } from '@/lib/topicTypes';
import { CATEGORY_ICONS } from './ServiceIcon';
import './categoryGroup.css';
import { Reveal } from '@/components/ui/Reveal';
import { usePresence } from '@/components/ui/usePresence';

const PENDING_EXIT_MS = 150;

// The 'pending changes' tag in a group's head: fades in when a card in the group changed, out when undone.
export function PendingTag({ show }) {
  const presence = usePresence(show, PENDING_EXIT_MS);
  if (!presence.mounted) return null;
  return <span className="pp-group-pending" data-closing={presence.closing || undefined}>שינויים ממתינים</span>;
}

export const TOPIC_SECTIONS = [
  { id: 'service', label: 'מפקדת מחנה', tint: '#E8826A' },
  { id: 'infosec', label: 'ביטחון מידע', tint: '#8FB3E8' },
  { id: 'ict', label: 'תקשוב', tint: '#9ED3F0' },
];

export function sectionOf(bookingTypeId) {
  return topicOf(bookingTypeId) ?? 'service';
}

export function groupBySection(items, typeOf) {
  return TOPIC_SECTIONS.map((section) => ({ ...section, items: items.filter((item) => sectionOf(typeOf(item)) === section.id) })).filter(
    (section) => section.items.length,
  );
}

export function CategoryGroup({ section, summary, open, onToggle, badge = null, count = 0, countLabel, className = '', children }) {
  const panelId = useId();
  const Picture = CATEGORY_ICONS[section.id];
  return (
    <section className={`pp-group${open ? ' open' : ''}${className ? ` ${className}` : ''}`}>
      <button type="button" className="pp-group-head" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        {Picture ? (
          <span className="pp-group-ic" style={{ '--tint': section.tint }}><Picture /><CountBadge count={count} label={countLabel} /></span>
        ) : null}
        <span className="pp-group-txt">
          <b>{section.label}</b>
          {summary ? <span>{summary}</span> : null}
        </span>
        {badge}
        <Icon name="down" className="pp-group-chev" />
      </button>
      <Reveal id={panelId} open={open} fade={false} className="pp-group-body" innerClassName="pp-group-inner">
        {children}
      </Reveal>
    </section>
  );
}
