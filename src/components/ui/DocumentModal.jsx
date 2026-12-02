'use client';

import { useCallback, useState } from 'react';
import { loadHelpDocument } from '@/lib/api/openDocument';
import { Button } from './Button';
import { Modal } from './Modal';

export function useDocumentPopup() {
  const [url, setUrl] = useState(null);

  const close = useCallback(() => {
    setUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  }, []);

  const show = useCallback(async (documentUrl) => {
    const objectUrl = await loadHelpDocument(documentUrl);
    if (objectUrl) setUrl(objectUrl);
  }, []);

  return { url, show, close };
}

export function DocumentModal({ popup, title = 'מסמך', approveLabel = 'קראתי ואני מאשר/ת', onApprove }) {
  if (!popup.url) return null;

  return (
    <Modal
      wide
      title={title}
      onClose={popup.close}
      footer={
        <>
          {onApprove ? (
            <Button
              variant="primary"
              onClick={() => {
                onApprove();
                popup.close();
              }}
            >
              {approveLabel}
            </Button>
          ) : null}
          <Button onClick={popup.close}>סגירה</Button>
        </>
      }
    >
      <iframe className="doc-frame" src={popup.url} title={title} />
    </Modal>
  );
}
