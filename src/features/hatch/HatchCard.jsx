'use client';

import { useMutation } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Seg } from '@/components/ui/Controls';
import { Notice } from '@/components/ui/Feedback';
import { ApiError } from '@/lib/api/client';
import { EASE_OUT, prefersReducedMotion } from '@/lib/motion';

import { channelName } from './results';

const channelsFor = (direction) => ['ftp', 'bucket'].map((value) => ({ value, label: channelName(direction, value) }));

const NOTICE_TONE = { bad: 'bad', warn: 'warn', ok: '', info: '' };

export function HatchCard({ title, hint, button, run, read, withForce = true, children, filters = {}, ftpOnlyFilters = false, next, forceLabel = 'שליחה בכפייה', direction = 'export' }) {
  const [force, setForce] = useState(false);
  const [channel, setChannel] = useState('ftp');
  const forceApplies = withForce && channel === 'ftp';
  const filtersApply = !ftpOnlyFilters || channel === 'ftp';
  const [shown, setShown] = useState(null);
  const mutation = useMutation({
    mutationFn: () => run({ channel, ...(filtersApply ? filters : {}), ...(forceApplies ? { force: force ? 1 : 0 } : {}) }),
    onSuccess: (data) => {
      const extra = next?.(data);
      setShown((prev) => ({ seq: (prev?.seq ?? 0) + 1, lines: [...read(data), ...(extra ? [extra] : [])], failure: null }));
    },
    onError: (error) => setShown((prev) => ({ seq: (prev?.seq ?? 0) + 1, lines: [], failure: error instanceof ApiError ? error.message : 'הפעולה נכשלה. נסו שוב.' })),
  });

  const resultBox = useRef(null);
  const lastHeight = useRef(0);
  useLayoutEffect(() => {
    const box = resultBox.current;
    if (!box || !shown) return;
    const to = box.scrollHeight;
    const from = lastHeight.current;
    lastHeight.current = to;
    if (prefersReducedMotion()) return;
    const glide = Math.abs(to - from) < 1 ? null : box.animate([{ height: `${from}px`, overflow: 'hidden' }, { height: `${to}px`, overflow: 'hidden' }], { duration: 320, easing: EASE_OUT });
    const fade = box.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 80, easing: EASE_OUT, fill: 'backwards' });
    return () => {
      glide?.cancel();
      fade?.cancel();
    };
  }, [shown]);

  return (
    <Card title={title} hint={hint}>
      <CardBody>
        <Seg label={`מסלול: ${title}`} options={channelsFor(direction)} value={channel} onChange={setChannel} />
        <div className="hatch-form">
          {children ? (
            <fieldset className="hatch-filters" disabled={!filtersApply} data-tip={filtersApply ? undefined : `הסינון חל רק ב${channelName(direction, 'ftp')}`}>
              {children}
            </fieldset>
          ) : null}
          {withForce ? (
            <Checkbox
              tip={forceApplies ? undefined : `ב${channelName(direction, 'bucket')} אין לכך משמעות`}
              checked={force}
              disabled={mutation.isPending || !forceApplies}
              onChange={(event) => setForce(event.target.checked)}
            >
              {forceLabel}
            </Checkbox>
          ) : null}
          <Button variant="primary" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {button}
          </Button>
        </div>
        <div ref={resultBox}>
          {shown ? (
            <div key={shown.seq} className="hatch-result" aria-live="polite" data-busy={mutation.isPending || undefined}>
              {shown.failure ? <Notice tone="bad">{shown.failure}</Notice> : null}
              {shown.lines.map((line, i) => (
                <Notice key={i} tone={NOTICE_TONE[line.tone]}>
                  {line.text}
                </Notice>
              ))}
            </div>
          ) : null}
        </div>
      </CardBody>
    </Card>
  );
}
