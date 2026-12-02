'use client';

import { DatePicker } from '@/components/ui/DateRangePicker';
import { Select } from '@/components/ui/Select';
import { TimePicker } from '@/components/ui/TimePicker';
import { choicePath } from './requesterData';

export function ChoiceField({ id, field, value, typed, onChange, onTyped, invalid, disabled = false }) {
  const path = choicePath(field.options, value);
  const chosen = path[path.length - 1] ?? null;
  const levels = [{ options: field.options, picked: path[0] ?? null }];
  path.forEach((node, index) => {
    if (node.children.length) levels.push({ options: node.children, picked: path[index + 1] ?? null, parent: node });
  });
  const boxProps = { id: `${id}-typed`, value: typed ?? '', 'aria-invalid': invalid || undefined, 'aria-label': chosen?.name, readOnly: disabled || undefined };

  return (
    <div className="rq-choice">
      {levels.map((level, index) => (
        <div key={level.parent?.id ?? 'root'} className="rq-choice-step">
          <Select
            id={index === 0 ? id : `${id}-${index}`}
            aria-label={index === 0 ? undefined : `${level.parent.name}: בחירה`}
            aria-invalid={invalid || undefined}
            disabled={disabled}
            value={level.picked?.id ?? ''}
            onChange={(event) => {
              onChange(event.target.value || (level.parent ? String(level.parent.id) : ''));
              onTyped('');
            }}
            all={index === 0 ? 'בחירה…' : 'בחירת תת-אפשרות…'} options={level.options} optionLabel={(option) => option.name} />
        </div>
      ))}
      {chosen?.isInput ? (
        <div key={`typed-${chosen.id}`} className="rq-choice-step">
          {chosen.inputType === 'date' ? (
            <DatePicker value={typed ?? ''} onChange={(day) => onTyped(day ?? '')} label={chosen.name} />
          ) : chosen.inputType === 'time' ? (
            <TimePicker value={typed ?? ''} onChange={(time) => onTyped(time ?? '')} label={chosen.name} invalid={invalid} />
          ) : (
            <input
              className="input"
              type={chosen.inputType}
              dir={chosen.ltr ? 'ltr' : undefined}
              placeholder={`${chosen.name}: הזנת ערך`}
              {...boxProps}
              onChange={(event) => onTyped(event.target.value)}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
