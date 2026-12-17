'use client';

import { useMutation } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { FileDrop } from '@/components/ui/FileDrop';
import { Seg } from '@/components/ui/Controls';
import { Notice } from '@/components/ui/Feedback';
import { Reveal } from '@/components/ui/Reveal';
import { ApiError } from '@/lib/api/client';
import { hatchApi } from '@/lib/api/endpoints';
import { EASE_OUT, prefersReducedMotion } from '@/lib/motion';

import { channelName, formatSize, uploadLines, uploadProblem, uploadRule, uploadSetProblem } from './results';

const channelsFor = (direction, upload) => ['ftp', 'bucket', ...(upload ? ['upload'] : [])].map((value) => ({ value, label: channelName(direction, value) }));

// 413: the request was stopped before the API (web server / PHP size limits), so there is no message from it
const uploadFailure = (error) => {
  if (error instanceof ApiError && error.status === 413) return 'הקבצים גדולים מדי לשרת. נסו להעלות פחות קבצים בכל פעם.';
  return error instanceof ApiError ? error.message : 'הפעולה נכשלה. נסו שוב.';
};

const NOTICE_TONE = { bad: 'bad', warn: 'warn', ok: '', info: '' };

export function HatchCard({ title, hint, button, run, read, withForce = true, children, filters = {}, ftpOnlyFilters = false, next, forceLabel = 'שליחה בכפייה', direction = 'export', uploadKind = null }) {
  const [force, setForce] = useState(false);
  const [channel, setChannel] = useState('ftp');
  const forceApplies = withForce && channel === 'ftp';
  const filtersApply = !ftpOnlyFilters || channel === 'ftp';
  // "upload": files picked or dropped here, handed to the server, which imports them at once
  const uploading = channel === 'upload';
  const [files, setFiles] = useState([]);
  const [turnedAway, setTurnedAway] = useState([]);
  const setProblem = uploading ? uploadSetProblem(files) : null;
  function addFiles(list) {
    const known = new Set(files.map((file) => file.name));
    const fresh = Array.from(list).filter((file) => !known.has(file.name));
    setTurnedAway(fresh.filter((file) => uploadProblem(uploadKind, file)).map((file) => `${file.name}: ${uploadProblem(uploadKind, file)}`));
    setFiles([...files, ...fresh.filter((file) => !uploadProblem(uploadKind, file))]);
  }
  const [shown, setShown] = useState(null);
  const mutation = useMutation({
    mutationFn: (request) => (request.uploading ? hatchApi.upload(uploadKind, request.files) : run(request.body)),
    onSuccess: (data, request) => {
      const extra = next?.(data);
      if (request.uploading) {
        setFiles([]);
        setTurnedAway([]);
      }
      setShown((prev) => ({ seq: (prev?.seq ?? 0) + 1, lines: [...(request.uploading ? uploadLines(data) : read(data)), ...(extra ? [extra] : [])], failure: null }));
    },
    onError: (error) => setShown((prev) => ({ seq: (prev?.seq ?? 0) + 1, lines: [], failure: uploadFailure(error) })),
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
        <Seg label={`מסלול: ${title}`} options={channelsFor(direction, Boolean(uploadKind))} value={channel} onChange={setChannel} />
        <div className="hatch-form">
          {children ? (
            <fieldset className="hatch-filters" disabled={!filtersApply} data-tip={filtersApply ? undefined : `הסינון חל רק ב${channelName(direction, 'ftp')}`}>
              {children}
            </fieldset>
          ) : null}
          {uploadKind ? (
            <Reveal open={uploading} className="hatch-upload-fold" innerClassName="hatch-upload">
              <FileDrop
                files={files}
                onAdd={addFiles}
                onRemove={(file) => setFiles(files.filter((one) => one !== file))}
                accept={uploadRule(uploadKind).accept}
                hint={`גררו לכאן או בחרו: ${uploadRule(uploadKind).hint}`}
                disabled={mutation.isPending}
                size={formatSize}
              />
              <Notice show={turnedAway.length > 0} tone="warn">{`לא נוספו: ${turnedAway.join(' · ')}`}</Notice>
              <Notice show={Boolean(setProblem)} tone="bad">{setProblem}</Notice>
            </Reveal>
          ) : null}
          {withForce ? (
            <Reveal open={!uploading} className="hatch-force-fold">
            <Checkbox
              tip={forceApplies ? undefined : `ב${channelName(direction, 'bucket')} אין לכך משמעות`}
              checked={force}
              disabled={mutation.isPending || !forceApplies}
              onChange={(event) => setForce(event.target.checked)}
            >
              {forceLabel}
            </Checkbox>
            </Reveal>
          ) : null}
          <Button variant="primary" data-tour="hatch-run" loading={mutation.isPending} disabled={uploading && (!files.length || Boolean(setProblem))} onClick={() => mutation.mutate({ uploading, files, body: { channel, ...(filtersApply ? filters : {}), ...(forceApplies ? { force: force ? 1 : 0 } : {}) } })}>
            {uploading ? `העלאה וייבוא${files.length ? ` של ${files.length} קבצים` : ''}` : button}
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
