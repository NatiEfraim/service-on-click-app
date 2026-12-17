'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { isTutorialMode } from '@/lib/tutorialMode';
import { useOverlay } from '@/components/ui/overlay';
import { useIsClient } from '@/components/ui/useIsClient';
import { downloadBlob } from '@/lib/export/download';
import { fetchCookieless, needsCookieless, useCookielessFile } from './cookielessFile';
import { attachmentLabel, FileGlyph, isPdf } from './FileGlyph';

function ViewerMedia({ item }) {
  const { src, failed } = useCookielessFile(item.url);
  if (failed) return <p className="lb-msg">לא ניתן להציג את הקובץ. נסו לסגור ולפתוח שוב.</p>;
  if (!src) return <p className="lb-msg">טוען…</p>;
  return isPdf(item) ? (
    <iframe key={item.url} src={src} title={item.label ?? item.name} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- an object URL, not a static image
    <img key={item.url} src={src} alt={item.label ?? item.name} />
  );
}

function ThumbImage({ attachment }) {
  const { src } = useCookielessFile(attachment.url);
  if (!src) return <FileGlyph attachment={attachment} />;
  // eslint-disable-next-line @next/next/no-img-element -- an object URL, not a static image
  return <img src={src} alt="" />;
}

async function downloadAttachment(attachment) {
  if (isTutorialMode()) return; // dummy data: nothing to download
  if (!needsCookieless(attachment.url)) {
    window.open(attachment.url, '_blank', 'noopener');
    return;
  }
  let src;
  try {
    src = await fetchCookieless(attachment.url);
  } catch {
    window.open(attachment.url, '_blank', 'noopener');
    return;
  }
  const blob = await (await fetch(src)).blob();
  downloadBlob(blob, attachment.label ?? attachment.name ?? 'קובץ');
}

function LightboxInner({ items, start, onClose }) {
  const [index, setIndex] = useState(start);
  const ref = useRef(null);
  useOverlay(ref, { onEscape: onClose });

  const many = items.length > 1;
  const go = (step) => setIndex((current) => (current + step + items.length) % items.length);

  useEffect(() => {
    if (!many) return;
    const onKey = (event) => {
      if (event.key === 'ArrowLeft') go(1);
      if (event.key === 'ArrowRight') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- go() depends only on items.length
  }, [many, items.length]);

  const item = items[index];
  if (!item?.url) return null;

  return (
    <div ref={ref} className="lightbox" role="dialog" aria-modal="true" aria-label={item.label ?? item.name}>
      <div className="lb-top">
        <span className="lb-title">
          <span className="lb-name">{item.label ?? item.name}</span>
          {many ? <bdi className="lb-count">{index + 1} מתוך {items.length}</bdi> : null}
        </span>
        <Button size="sm" onClick={onClose} aria-label="סגירה">
          <Icon name="x" />
          סגירה
        </Button>
      </div>
      <div
        className="lb-stage"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        {many ? (
          <button type="button" className="lb-nav lb-prev" aria-label="הקודם" onClick={() => go(-1)}>
            <Icon name="right" />
          </button>
        ) : null}
        <ViewerMedia key={item.url} item={item} />
        {many ? (
          <button type="button" className="lb-nav lb-next" aria-label="הבא" onClick={() => go(1)}>
            <Icon name="left" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Lightbox(props) {
  const isClient = useIsClient();
  if (!isClient) return null;
  return createPortal(<LightboxInner {...props} />, document.body);
}

const hasDownload = (attachment) => attachment.available && Boolean(attachment.url?.trim());

export function AttachmentsPanel({ attachments: given }) {
  const attachments = given.map((attachment, index) => ({ ...attachment, label: attachmentLabel(attachment, index + 1) }));
  const viewable = attachments.filter((attachment) => hasDownload(attachment) && attachment.inline);
  const [open, setOpen] = useState(null);

  return (
    <section className="panel">
      <header>
        <h2>קבצים ותמונות</h2>
        <span className="hint">{attachments.length}</span>
      </header>
      <div className="body">
        <div className="thumbs">
          {attachments.map((attachment) => {
            const key = `${attachment.kind}-${attachment.id}`;

            if (!hasDownload(attachment)) {
              return (
                <span key={key} className="thumb missing" data-tip="הקובץ טרם התקבל מהאפליקציה">
                  <FileGlyph attachment={attachment} />
                  <span className="nm">{attachment.label} · טרם התקבל</span>
                </span>
              );
            }

            if (!attachment.inline) {
              return (
                <button key={key} type="button" className="thumb" aria-label={`הורדת ${attachment.label}`} onClick={() => void downloadAttachment(attachment).catch(() => {})}>
                  <FileGlyph attachment={attachment} download />
                  <span className="nm">
                    <Icon name="file" />
                    {attachment.label}
                  </span>
                </button>
              );
            }

            const position = viewable.findIndex((item) => item.kind === attachment.kind && item.id === attachment.id);
            return (
              <button key={key} type="button" className="thumb" aria-label={`פתיחת ${attachment.label}`} onClick={() => setOpen(position)}>
                {isPdf(attachment) ? (
                  <FileGlyph attachment={attachment} />
                ) : (
                  <ThumbImage attachment={attachment} />
                )}
                <span className="nm">
                  <Icon name={attachment.kind === 'image' ? 'image' : 'file'} />
                  {attachment.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {open !== null ? <Lightbox items={viewable} start={open} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}
