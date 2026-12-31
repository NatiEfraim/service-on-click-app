export function SyncPreview({ counts, byRank = false }) {
  const lines = [
    [counts.created, 'משתמשים חדשים ייווצרו'],
    [counts.existing, 'משתמשים קיימים ייבדקו ויעודכנו'],
    [counts.moved, `מהם יעברו ליחידה הזו מיחידה אחרת${byRank ? '' : ' כמשתמשים רגילים'}, בלי התפקידים והמחלקה הקודמים`],
    [counts.moved_away, 'משתמשים שכבר לא ביחידה הזו ב-Vatican יעברו ליחידה החדשה שלהם במערכת, כמשתמשים רגילים בלי התפקידים והמחלקה הקודמים'],
    [counts.unanswered, 'משתמשים ש-Vatican לא ענה עליהם כעת לא ישתנו, והבדיקה תחזור במשיכה הבאה'],
    [counts.unchecked, 'משתמשים נוספים שכבר לא ביחידה הזו ייבדקו מול Vatican במהלך המשיכה: יעברו ליחידה החדשה שלהם או יסומנו כלא פעילים, והקריאות הפתוחות שלהם יבוטלו'],
    [counts.merged, 'אנשים הגיעו פעמיים מ-Vatican, וכל אחד מהם יישמר פעם אחת', 'אדם אחד הגיע פעמיים מ-Vatican, ויישמר פעם אחת'],
    [counts.skipped, 'רשומות בלי מספר אישי תקין ידולגו'],
  ].filter(([count]) => count > 0);

  return (
    <>
      <ul style={{ margin: 0, paddingInlineStart: 18 }}>
        {lines.map(([count, text, one]) => <li key={text}>{count === 1 && one ? one : `${count} ${text}`}</li>)}
      </ul>
      {counts.deleted > 0 ? (
        <p style={{ marginBlockEnd: 0, color: 'var(--bad)', fontWeight: 700 }}>
          {counts.deleted} משתמשים שכבר לא ב-Vatican, או שהיחידה החדשה שלהם לא נמצאת באפליקציה, יסומנו כלא פעילים: כל התפקידים וההרשאות שלהם יוסרו. מי שיופיע שוב ב-Vatican יחזור כמשתמש רגיל.
        </p>
      ) : counts.unchecked > 0 ? null : (
        <p style={{ marginBlockEnd: 0 }}>אף משתמש לא יסומן כלא פעיל.</p>
      )}
      {counts.unit_not_sent > 0 ? (
        <p style={{ marginBlockEnd: 0 }}>
          מתוכם {counts.unit_not_sent} עברו ליחידה שכבר נוצרה במערכת וממתינה לשליחה לאפליקציה. אם מושכים אחרי שתישלח, בדרך כלל תוך 15 דקות, הם יעברו אליה ויישארו פעילים.
        </p>
      ) : null}
      {counts.canceled_bookings > 0 ? (
        <p style={{ marginBlockEnd: 0, color: 'var(--bad)', fontWeight: 700 }}>
          {counts.canceled_bookings} קריאות פתוחות של מי שעוזב או עובר ליחידה אחרת יבוטלו.
        </p>
      ) : null}
    </>
  );
}
