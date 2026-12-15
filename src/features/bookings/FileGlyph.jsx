import { Icon } from '@/components/ui/Icon';

// File-type detection for attachments, their readable labels, and the file-type glyph shown for files without a preview.

const STORED_NAME = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}(\.[a-z0-9]+)?$|^[0-9a-f]{24,}(\.[a-z0-9]+)?$/i;

export function attachmentLabel(attachment, number) {
  const name = (attachment.name ?? '').trim();
  if (name && !STORED_NAME.test(name)) return name;
  return `${attachment.kind === 'image' ? 'תמונה' : isPdf(attachment) ? 'מסמך PDF' : 'קובץ'} ${number}`;
}

export const isPdf = (attachment) => (attachment.mime ?? '').toLowerCase() === 'application/pdf' || (attachment.name ?? '').toLowerCase().endsWith('.pdf');

function fileType(attachment) {
  const name = (attachment.name ?? attachment.url ?? '').split('?')[0].toLowerCase();
  const mime = (attachment.mime ?? '').toLowerCase();
  const ext = isPdf(attachment) ? 'pdf' : (name.match(/\.([a-z0-9]{2,4})$/)?.[1] ?? '');
  let tone = 'other';
  if (ext === 'pdf') tone = 'pdf';
  else if (/^(docx?|rtf|odt)$/.test(ext) || mime.includes('word')) tone = 'doc';
  else if (/^(xlsx?|csv|ods)$/.test(ext) || mime.includes('sheet') || mime.includes('excel')) tone = 'xls';
  else if (/^(pptx?|odp)$/.test(ext) || mime.includes('presentation') || mime.includes('powerpoint')) tone = 'ppt';
  else if (/^(png|jpe?g|gif|webp|heic|bmp)$/.test(ext) || mime.startsWith('image/') || attachment.kind === 'image') tone = 'img';
  return { ext: ext ? ext.toUpperCase() : tone === 'img' ? 'IMG' : 'קובץ', tone };
}

const FILE_MARKS = {
  pdf: (
    <>
      <rect x="3" y="3" width="15" height="3" rx="1.5" className="fg-ink" />
      <rect x="3" y="10" width="24" height="2" rx="1" />
      <rect x="3" y="15" width="24" height="2" rx="1" />
      <rect x="3" y="20" width="16" height="2" rx="1" />
    </>
  ),
  doc: (
    <>
      <rect x="3" y="3" width="24" height="3" rx="1.5" className="fg-ink" />
      <rect x="3" y="9" width="24" height="2" rx="1" />
      <rect x="3" y="13" width="24" height="2" rx="1" />
      <rect x="3" y="17" width="24" height="2" rx="1" />
      <rect x="3" y="21" width="13" height="2" rx="1" />
    </>
  ),
  xls: (
    <>
      <rect x="2" y="2" width="26" height="22" rx="2" className="fg-frame" />
      <rect x="2" y="2" width="26" height="6" rx="2" className="fg-ink" />
      <path d="M11 2v22M20 2v22M2 13h26M2 18.5h26" className="fg-grid" />
    </>
  ),
  ppt: (
    <>
      <rect x="2" y="3" width="26" height="18" rx="2" className="fg-frame" />
      <rect x="7" y="12" width="4" height="6" rx="1" className="fg-ink" />
      <rect x="13" y="8" width="4" height="10" rx="1" className="fg-ink" />
      <rect x="19" y="10" width="4" height="8" rx="1" />
      <rect x="13" y="22" width="4" height="3" rx="1" />
    </>
  ),
  img: (
    <>
      <rect x="2" y="2" width="26" height="22" rx="3" className="fg-frame" />
      <circle cx="21" cy="8.5" r="3" className="fg-ink" />
      <path d="M2 21l8-8 6 6 4-4 8 8v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" className="fg-ink" />
    </>
  ),
  other: (
    <>
      <rect x="3" y="6" width="24" height="2" rx="1" />
      <rect x="3" y="11" width="24" height="2" rx="1" />
      <rect x="3" y="16" width="16" height="2" rx="1" />
    </>
  ),
};

export function FileGlyph({ attachment, download = false }) {
  const { ext, tone } = fileType(attachment);
  return (
    <span className={`ph file-glyph tone-${tone}`} aria-hidden="true">
      <span className="fg-page">
        <svg className="fg-mark" viewBox="0 0 30 26">
          {FILE_MARKS[tone]}
        </svg>
        <span className="fg-badge">{ext}</span>
      </span>
      {download ? (
        <span className="fg-dl">
          <Icon name="download" />
        </span>
      ) : null}
    </span>
  );
}
