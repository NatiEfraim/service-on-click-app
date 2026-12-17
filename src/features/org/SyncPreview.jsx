/** What pulling a unit's people would do (POST vatican/sync-users/preview), shown before it is confirmed. */
export function SyncPreview({ counts }) {
  const lines = [
    [counts.created, 'משתמשים חדשים ייווצרו'],
    [counts.existing, 'משתמשים קיימים ייבדקו ויעודכנו'],
    [counts.kept_with_role, 'בעלי תפקיד שלא ב-Vatican יישארו'],
    [counts.skipped, 'רשומות בלי מספר אישי תקין ידולגו'],
  ].filter(([count]) => count > 0);

  return (
    <>
      <ul style={{ margin: 0, paddingInlineStart: 18 }}>
        {lines.map(([count, text]) => <li key={text}>{count} {text}</li>)}
      </ul>
      {counts.deleted > 0 ? (
        <p style={{ marginBlockEnd: 0, color: 'var(--bad)', fontWeight: 700 }}>
          {counts.deleted} משתמשים שכבר לא ב-Vatican יימחקו לצמיתות, יחד עם {counts.deleted_bookings} קריאות שלהם. לא ניתן לשחזר.
        </p>
      ) : (
        <p style={{ marginBlockEnd: 0 }}>אף משתמש לא יימחק.</p>
      )}
    </>
  );
}
