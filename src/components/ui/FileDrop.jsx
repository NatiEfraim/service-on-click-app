'use client';

import { useRef, useState } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

const iconFor = (file) => {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) return 'file';
  if (/\.(jpe?g|png|gif|webp)$/.test(name)) return 'image';
  if (name.endsWith('.zip')) return 'layers';
  return 'file';
};

/**
 * A place to drop files or pick them (a button opens the file picker), and the list of the picked ones, each with its
 * size and a button that takes it off. `onAdd(fileList)` gets what was dropped or picked (the caller checks it);
 * `onRemove(file)`; `size(bytes)` writes a file's size. Styles: components.css (.file-drop, .file-list).
 */
export function FileDrop({ files, onAdd, onRemove, accept, multiple = true, hint, buttonLabel = 'בחירת קבצים', disabled = false, size }) {
  const picker = useRef(null);
  const [over, setOver] = useState(false);
  return (
    <>
      <div
        className={`file-drop${over ? ' over' : ''}${disabled ? ' disabled' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (!disabled) onAdd(event.dataTransfer.files);
        }}
      >
        <Button size="sm" icon="clip" onClick={() => picker.current?.click()} disabled={disabled}>
          {buttonLabel}
        </Button>
        {hint ? <span className="small muted">{hint}</span> : null}
        <input
          ref={picker}
          type="file"
          hidden
          multiple={multiple}
          accept={accept}
          onChange={(event) => {
            onAdd(event.target.files);
            event.target.value = '';
          }}
        />
      </div>
      {files.length ? (
        <ul className="file-list">
          {files.map((file) => (
            <li key={`${file.name}-${file.size}`}>
              <Icon name={iconFor(file)} />
              <span className="file-name" dir="ltr">{file.name}</span>
              {size ? <span className="file-size small muted">{size(file.size)}</span> : null}
              <button type="button" aria-label={`הסרת ${file.name}`} disabled={disabled} onClick={() => onRemove(file)}>
                <Icon name="x" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
