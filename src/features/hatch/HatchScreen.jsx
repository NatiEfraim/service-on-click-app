'use client';

import { Select } from '@/components/ui/Select';
import { useState } from 'react';
import { Field } from '@/components/ui/Field';
import { PageHead } from '@/components/ui/PageHead';
import { hatchApi } from '@/lib/api/endpoints';
import { useSession } from '@/providers/SessionProvider';
import { exportLines, formFieldsLines, importLines, importSucceeded, orgLines } from './results';
import { HatchCard } from './HatchCard';

export function HatchScreen() {
  const { catalog } = useSession();
  const [bookingTypeId, setBookingTypeId] = useState('');
  const [statusId, setStatusId] = useState('');
  const statusFilters = { ...(bookingTypeId ? { booking_type_id: Number(bookingTypeId) } : {}), ...(statusId ? { status_id: Number(statusId) } : {}) };

  return (
    <div>
      <PageHead title="צוהר דיגיטלי" hideTitle />

      <div className="hatch-cols">
      <section>
      <h2 className="hatch-section">שליחה לאפליקציה</h2>
      <div className="hatch-stack">
        <HatchCard
          title="קובץ סטטוס הזמנות"
          hint="ההחלטות האחרונות שטרם אושרו על ידי האפליקציה"
          button="שלח קובץ סטטוס הזמנות"
          run={hatchApi.exportBookingStatus}
          read={(data) => exportLines(data, 'הזמנות', 'bookings')}
          filters={statusFilters}
          ftpOnlyFilters
        >
          <Field label="תחום">
            <Select value={bookingTypeId} onChange={(event) => setBookingTypeId(event.target.value)} all="כל התחומים" options={catalog.booking_types} />
          </Field>
          <Field label="סטטוס">
            <Select value={statusId} onChange={(event) => setStatusId(event.target.value)} all="כל הסטטוסים" options={catalog.statuses} />
          </Field>
        </HatchCard>
        <HatchCard
          title="קובץ משתמשים"
          hint="אנשים שהתפקידים שלהם השתנו וטרם נשלחו"
          button="שלח קובץ משתמשים"
          run={hatchApi.exportUsers}
          read={(data) => exportLines(data, 'משתמשים', 'users')}
        />
        <HatchCard
          title="קובץ הגדרות מערכת"
          hint="רשומות ההגדרות שהשתנו כאן וטרם נשלחו"
          button="שלח קובץ הגדרות מערכת"
          run={hatchApi.exportSystemReferences}
          read={(data) => exportLines(data, 'הגדרות', 'records')}
        />
        <HatchCard
          title="קובץ יחידות ומחלקות"
          hint="יחידות שהמזהה או השם שלהן באפליקציה השתנה או שנמחקו, או שמחלקה שלהן נוספה, הושבתה, הועברה או שהמזהה או השם שלה באפליקציה השתנה, או ששיוך סוגי הקריאות של מפקדת המחנה ליחידה או למחלקה השתנה. כולל את סוגי הקריאות של מפקדת המחנה המשויכים לכל יחידה ומחלקה."
          button="שלח קובץ יחידות ומחלקות"
          run={hatchApi.exportOrg}
          read={orgLines}
        />
        <HatchCard
          title="קובץ טפסים"
          hint="טפסי מפקדת המחנה שאפשרויות הבחירה שלהם השתנו וטרם נשלחו"
          button="שלח קובץ טפסים"
          run={hatchApi.exportFormFields}
          read={formFieldsLines}
        />
      </div>
      </section>

      <section>
      <h2 className="hatch-section">קבלה מהאפליקציה</h2>
      <div className="hatch-stack">
        <HatchCard
          title="1. קובץ הזמנות"
          hint="ההזמנות שהמשתמשים שלחו באפליקציה"
          button="ייבא קובץ הזמנות"
          run={hatchApi.importBookingJson} uploadKind="bookings"
          read={importLines}
          direction="import"
          forceLabel="לקיחה מחדש מה-FTP"
          next={(data) => (importSucceeded(data) ? { tone: 'info', text: 'השלב הבא: ייבוא הקבצים המצורפים, ואחריו ייבוא לוג הפעולות.' } : null)}
        />
        <HatchCard
          title="2. קבצים מצורפים"
          hint="קבצים ותמונות של ההזמנות"
          button="ייבא קבצים מצורפים"
          run={hatchApi.importFiles} uploadKind="files"
          read={importLines}
          direction="import"
          forceLabel="לקיחה מחדש מה-FTP"
          next={(data) => (importSucceeded(data) ? { tone: 'info', text: 'השלב הבא: ייבוא לוג הפעולות.' } : null)}
        />
        <HatchCard
          title="3. קובץ לוג פעולות"
          hint="יש לייבא את קובץ ההזמנות לפני ייבוא לוג הפעולות"
          button="ייבא קובץ לוג פעולות"
          run={hatchApi.importApplicationLogJson} uploadKind="application_log"
          read={importLines}
          direction="import"
          forceLabel="לקיחה מחדש מה-FTP"
        />
      </div>
      </section>
      </div>
    </div>
  );
}
