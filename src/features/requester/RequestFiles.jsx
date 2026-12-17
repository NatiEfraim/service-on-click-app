'use client';

import { useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ATTACH_ACCEPT, MAX_FILES } from './requesterData';

/** The attachments field of the request form. `attachments` is useRequestFiles()'s result; `onTemplate` opens the blank form. */
export function RequestFiles({ attachments, required, note, templateUrl, onTemplate, invalid, error }) {
  const picker = useRef(null);
  const { files, add, remove } = attachments;

  return (
    <div className="field wide" data-focus-id="rq-files" data-tour="request-files">
      <span className="label">
        קבצים מצורפים
        {required ? <span className="req" aria-hidden> *</span> : null}
      </span>
      {note.length ? (
        <ul className="rq-hint rq-note">
          {note.map((line) => <li key={line}>{line}</li>)}
        </ul>
      ) : null}
      {templateUrl ? (
        <div>
          <Button size="sm" icon="download" onClick={onTemplate}>
            הורדת הטופס למילוי
          </Button>
        </div>
      ) : null}
      <div
        className="rq-drop"
        aria-invalid={invalid ? true : undefined}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); add(event.dataTransfer.files); }}
      >
        <Button size="sm" icon="clip" onClick={() => picker.current?.click()} disabled={files.length >= MAX_FILES}>צירוף קבצים</Button>
        <span className="small muted">תמונות או PDF, עד {MAX_FILES} קבצים, עד 10MB כל אחד {required ? '(חובה)' : '(לא חובה)'}</span>
        <input ref={picker} type="file" hidden multiple accept={ATTACH_ACCEPT} onChange={(event) => { add(event.target.files); event.target.value = ''; }} />
      </div>
      {error ? <span className="rq-err">{error}</span> : null}
      {files.length ? (
        <ul className="rq-files">
          {files.map((file) => (
            <li key={`${file.name}-${file.size}`}>
              <Icon name={file.type === 'application/pdf' ? 'file' : 'image'} />
              <span>{file.name}</span>
              <button type="button" aria-label={`הסרת ${file.name}`} onClick={() => remove(file)}>
                <Icon name="x" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
