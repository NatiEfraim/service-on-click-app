'use client';

import { selectsApi } from '@/lib/api/endpoints';
import { PdfDocField } from './PdfDocField';

// The PDF files managed on the choices screen: the guidelines file and the form to fill in.

export function GuidelinesFile({ isSuper, helpUrl }) {
  return (
    <PdfDocField
      title="קובץ ההנחיות"
      hint="הקובץ שהפונים רואים בחלון ההנחיות שליד ההצהרה. PDF, עד 10MB; הקובץ החדש מחליף את הקודם לכל היחידות."
      uploadLabel="העלאת קובץ הנחיות (PDF)"
      modalTitle="הנחיות ביטחון המידע"
      currentUrl={helpUrl}
      upload={(file) => selectsApi.uploadGuidelines(isSuper, file)}
      successText="קובץ ההנחיות הועלה בהצלחה."
    />
  );
}

export function FormTemplateFile({ isSuper, bookingTypeId, note, currentUrl, onUploaded }) {
  return (
    <PdfDocField
      title="הטופס למילוי"
      hint="הקובץ שהפונים מורידים, ממלאים בכתב יד וסורקים חזרה כצרופה. PDF, עד 10MB; הקובץ החדש מחליף את הקודם."
      uploadLabel="העלאת הטופס למילוי (PDF)"
      modalTitle="הטופס למילוי"
      currentUrl={currentUrl}
      upload={(file) => selectsApi.uploadFormTemplate(isSuper, bookingTypeId, file)}
      successText="הטופס להורדה הועלה בהצלחה."
      onUploaded={onUploaded}
    >
      {note.length ? (
        <ul className="small muted ch-doc-note">
          {note.map((line) => <li key={line}>{line}</li>)}
        </ul>
      ) : null}
    </PdfDocField>
  );
}
