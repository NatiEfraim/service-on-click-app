export function SyncPreview({ counts }) {
  const lines = [
    [counts.created, 'משתמשים חדשים ייווצרו'],
    [counts.existing, 'משתמשים קיימים ייבדקו ויעודכנו'],
    [counts.moved, 'מהם יעברו ליחידה הזו מיחידה אחרת כמשתמשים רגילים, בלי התפקידים והמחלקה הקודמים'],
    [counts.skipped, 'רשומות בלי מספר אישי תקין ידולגו'],
  ].filter(([count]) => count > 0);

  return (
    <>
      <ul style={{ margin: 0, paddingInlineStart: 18 }}>
        {lines.map(([count, text]) => <li key={text}>{count} {text}</li>)}
      </ul>
      {counts.deleted > 0 ? (
        <p style={{ marginBlockEnd: 0, color: 'var(--bad)', fontWeight: 700 }}>
          {counts.deleted} משתמשים שכבר לא ב-Vatican יסומנו כלא פעילים: כל התפקידים וההרשאות שלהם יוסרו
          {counts.canceled_bookings > 0 ? ` ו-${counts.canceled_bookings} קריאות פתוחות שלהם יבוטלו` : ''}. מי שיופיע שוב ב-Vatican יחזור כמשתמש רגיל.
        </p>
      ) : (
        <p style={{ marginBlockEnd: 0 }}>אף משתמש לא יסומן כלא פעיל.</p>
      )}
    </>
  );
}
