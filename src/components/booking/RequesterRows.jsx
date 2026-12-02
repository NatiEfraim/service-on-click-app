export function RequesterRows({ name, personalId, phone }) {
  return (
    <>
      <dt>מבקש</dt>
      <dd>{name || '—'}</dd>
      {personalId ? (
        <>
          <dt>ת&quot;ז</dt>
          <dd><span className="ltr">{personalId}</span></dd>
        </>
      ) : null}
      {phone ? (
        <>
          <dt>טלפון</dt>
          <dd><span className="ltr">{phone}</span></dd>
        </>
      ) : null}
    </>
  );
}
