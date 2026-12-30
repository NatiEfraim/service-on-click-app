import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { fmtLongHours } from '@/lib/format';
import { rangeKey, rangesOf, rangeText } from '@/lib/targets';

export function TargetList({ targets, picked, onEdit }) {
  return (
    <ul className="target-list">
      {rangesOf(targets).map((range) => {
        const { warn_ratio: warnRatio } = range.domain ?? range.choices[0];
        const isPicked = picked ? rangeKey(picked) === rangeKey(range) : false;
        return (
          <li key={rangeKey(range)} className={isPicked ? 'picked' : undefined}>
            <div className="target-row">
              <span className="target-range">{rangeText(range)}</span>
              <b>{range.domain ? fmtLongHours(range.domain.target_hours) : 'רק לפי בחירה בטופס'}</b>
              <span className="small muted">התראה מוקדמת ב-{Math.round(warnRatio * 100)}% מהזמן</span>
              {onEdit ? (
                <Button size="sm" variant="ghost" icon="edit" disabled={isPicked} aria-label={`עריכת היעד ${rangeText(range)}`} onClick={() => onEdit(range)}>
                  {isPicked ? 'בעריכה' : 'עריכה'}
                </Button>
              ) : null}
            </div>
            {range.choices.length ? (
              <div className="target-chips">
                {range.choices.map((row) => (
                  <Chip key={`${row.form_field_id}:${row.option_field_id}`}>
                    {row.choice_label ?? 'בחירה שהוסרה'}: <b>{fmtLongHours(row.target_hours)}</b>
                  </Chip>
                ))}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
