import { Guard } from '@/components/layout/Guard';
import { BookingsReportScreen } from '@/features/reports/BookingsReportScreen';

export default function Page() {
  return (
    <Guard title={'דו"חות'} capability="reports.view">
      <BookingsReportScreen />
    </Guard>
  );
}
