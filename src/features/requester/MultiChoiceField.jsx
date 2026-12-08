'use client';

import { Checkbox } from '@/components/ui/Checkbox';
import { leafChoices } from './requesterData';

export function MultiChoiceField({ id, labelId, field, value, onChange, invalid, disabled = false }) {
  const leaves = leafChoices(field.options);
  const picked = new Set((Array.isArray(value) ? value : []).map(String));

  const toggle = (optionId) => {
    const next = new Set(picked);
    if (next.has(optionId)) next.delete(optionId);
    else next.add(optionId);
    onChange(leaves.map((leaf) => String(leaf.id)).filter((leafId) => next.has(leafId)));
  };

  return (
    <div id={id} className="rq-multi" role="group" aria-labelledby={labelId} aria-invalid={invalid || undefined}>
      {leaves.map((leaf) => (
        <Checkbox key={leaf.id} checked={picked.has(String(leaf.id))} disabled={disabled} onChange={() => toggle(String(leaf.id))}>
          {leaf.label}
        </Checkbox>
      ))}
    </div>
  );
}
