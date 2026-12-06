'use client';

import { AnimatedText } from '@/components/ui/AnimatedText';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { OPTION_FIELD_TYPES } from '@/lib/labels';
import { EASE_IN, prefersReducedMotion } from '@/lib/motion';

// a removed option fades out and its row folds shut before the list reloads without it
export async function collapseOptionRow(optionId) {
  const row = document.querySelector(`[data-option-row="${optionId}"]`);
  if (!row || prefersReducedMotion()) return;
  const height = `${row.getBoundingClientRect().height}px`;
  const fade = row.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE_IN, fill: 'forwards' });
  const fold = row.animate([{ height, overflow: 'hidden' }, { height: '0px', overflow: 'hidden' }], { duration: 220, delay: 100, easing: EASE_IN, fill: 'forwards' });
  await Promise.allSettled([fade.finished, fold.finished]);
}

function canHoldChildren(option) {
  if (option.is_input) return false;
  if (option.field_type_id != null) return OPTION_FIELD_TYPES.includes(option.field_type_id);
  return option.has_category;
}

export function OptionRows({ nodes, depth, canEdit, onEdit, onAddChild, onRemove, lastRoot, removingId = null }) {
  return (
    <>
      {nodes.map((node, index) => {
        const { option } = node;
        const isCategory = node.children.length > 0;
        const blocked = isCategory ? 'יש להסיר קודם את תתי האפשרויות' : lastRoot && depth === 0 ? 'שדה בחירה חייב לכלול לפחות אפשרות אחת' : '';
        return (
          <div key={option.id} data-option-row={option.id}>
            <div className={`st-opt${isCategory ? ' cat' : ''}${removingId === option.id ? ' leaving' : ''}`} style={{ '--depth': depth, '--i': Math.min(index, 12) }}>
              <span className="name"><AnimatedText>{option.name}</AnimatedText></span>
              {option.code ? <Chip tone="info" title="הקוד הקבוע של האפשרות"><span className="ltr">{option.code}</span></Chip> : null}
              {option.is_input ? <Chip tone="acc">הזנת ערך</Chip> : null}
              {isCategory ? <Chip>{node.children.length} תתי-אפשרויות</Chip> : null}
              {canEdit ? (
                <span className="st-actions">
                  {canHoldChildren(option) ? (
                    <Button size="sm" icon="plus" aria-label={`הוספת תת-אפשרות ל${option.name}`} data-tip="הוספת תת-אפשרות" onClick={() => onAddChild(option)} />
                  ) : null}
                  <Button size="sm" icon="edit" data-tip="עריכה" aria-label={`עריכת האפשרות ${option.name}`} onClick={() => onEdit(option)} />
                  <Button size="sm" variant="danger" icon="trash" aria-label={`הסרת האפשרות ${option.name}`} data-tip={blocked || 'הסרה מהטופס'} disabled={Boolean(blocked)} onClick={() => onRemove(node)} />
                </span>
              ) : null}
            </div>
            {isCategory ? (
              <OptionRows nodes={node.children} depth={depth + 1} canEdit={canEdit} onEdit={onEdit} onAddChild={onAddChild} onRemove={onRemove} lastRoot={false} removingId={removingId} />
            ) : null}
          </div>
        );
      })}
    </>
  );
}
