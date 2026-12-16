'use client';

import { useState } from 'react';
import { MAX_FILE_BYTES, MAX_FILES } from './requesterData';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];

/** The request form's attachments. They are dropped when the form stops allowing files; `onAdd` runs on every pick. */
export function useRequestFiles(allowed, onAdd) {
  const [files, setFiles] = useState([]);
  const [note, setNote] = useState('');

  const [allowedBefore, setAllowedBefore] = useState(allowed);
  if (allowedBefore !== allowed) {
    setAllowedBefore(allowed);
    if (!allowed) {
      setFiles([]);
      setNote('');
    }
  }

  const add = (list) => {
    onAdd?.();
    const picked = Array.from(list ?? []);
    const notes = [];
    let good = picked.filter((file) => ALLOWED_TYPES.includes(file.type));
    if (good.length < picked.length) notes.push('ניתן לצרף תמונות (jpg, png, gif, webp) או PDF בלבד.');
    const small = good.filter((file) => file.size <= MAX_FILE_BYTES);
    if (small.length < good.length) notes.push('גודל קובץ מרבי הוא 10MB.');
    good = small;
    setFiles((previous) => {
      const fresh = good.filter((file) => !previous.some((other) => other.name === file.name && other.size === file.size));
      const room = Math.max(0, MAX_FILES - previous.length);
      if (fresh.length > room) notes.push(`ניתן לצרף עד ${MAX_FILES} קבצים.`);
      return [...previous, ...fresh.slice(0, room)];
    });
    setNote(notes.join(' '));
  };
  const remove = (file) => setFiles((previous) => previous.filter((other) => other !== file));

  return { files, note, setNote, add, remove };
}
