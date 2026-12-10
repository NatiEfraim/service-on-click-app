'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DocumentModal, useDocumentPopup } from '@/components/ui/DocumentModal';
import { FormError } from '@/components/ui/Feedback';
import { MAX_FILE_BYTES } from '@/features/requester/requesterData';
import { useSaveMutation } from '@/lib/useSaveMutation';

/**
 * One PDF document of the settings: its title and hint, an upload button (PDF only, up to MAX_FILE_BYTES), a button
 * that shows the current file in a modal, and an inline problem line. children: optional extra notes under the hint.
 */
export function PdfDocField({ title, hint, uploadLabel, modalTitle, currentUrl, upload, successText, onUploaded, children }) {
  const picker = useRef(null);
  const popup = useDocumentPopup();
  const [problem, setProblem] = useState('');

  const save = useSaveMutation({
    mutationFn: upload,
    success: (result) => result.message || successText,
    onSaved: () => { setProblem(''); onUploaded?.(); },
    onFailed: (error) => setProblem(error.message || 'ההעלאה נכשלה.'),
  });

  function pick(list) {
    const file = Array.from(list ?? [])[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setProblem('ניתן להעלות קובץ PDF בלבד.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setProblem('גודל הקובץ המרבי הוא 10MB.');
      return;
    }
    setProblem('');
    save.mutate(file);
  }

  return (
    <div className="ch-doc">
      <b>{title}</b>
      <span className="small muted">{hint}</span>
      {children}
      <div className="ch-doc-act">
        <Button size="sm" variant="primary" icon="clip" loading={save.isPending} onClick={() => picker.current?.click()}>
          {uploadLabel}
        </Button>
        <Button
          size="sm"
          icon="eye"
          disabled={!currentUrl}
          onClick={() => void popup.show(currentUrl).catch((error) => setProblem(error?.message || 'לא ניתן לפתוח את הקובץ כעת.'))}
        >
          צפייה בקובץ הנוכחי
        </Button>
        <input ref={picker} type="file" hidden accept="application/pdf" onChange={(event) => { pick(event.target.files); event.target.value = ''; }} />
      </div>
      <FormError>{problem}</FormError>
      <DocumentModal popup={popup} title={modalTitle} />
    </div>
  );
}
