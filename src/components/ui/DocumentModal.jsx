'use client';

import { useCallback, useState } from 'react';
import { loadHelpDocument } from '@/lib/api/openDocument';
import { Button } from './Button';
import { Modal } from './Modal';

/**
 * A document the API serves behind the login (the הנחיות ביטחון המידע PDF), shown over the screen instead of in a tab
 * of its own: `show(url)` fetches it with the session and opens it, `close()` revokes the object URL it held. An
 * absolute URL belongs to somebody else's site, so it opens in a new tab and nothing opens here (`url` stays null).
 * `show` rejects with the server's message, which each screen shows where its own errors go.
 */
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

/**
 * The popup itself, drawn only while `popup` (useDocumentPopup) holds a document. With `onApprove` the footer carries
 * the approving action too - reading the guidelines and confirming them are then one gesture.
 */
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
