import { PhoneText } from '@/components/ui/Phone';

export function RequesterRows({ name, personalNumber, personalId, phone }) {
  return (
    <>
      <dt>מבקש</dt>
      <dd>{name || '—'}</dd>
      {personalNumber ? (
        <>
          <dt>מספר אישי</dt>
          <dd><span className="ltr">{personalNumber}</span></dd>
        </>
      ) : null}
      {personalId ? (
        <>
          <dt>ת&quot;ז</dt>
          <dd><span className="ltr">{personalId}</span></dd>
        </>
      ) : null}
      {phone ? (
        <>
          <dt>טלפון</dt>
          <dd><PhoneText value={phone} /></dd>
        </>
      ) : null}
    </>
  );
}
