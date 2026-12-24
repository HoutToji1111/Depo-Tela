import { useCallback, useState } from 'react';
import { api } from '../../app/client';
import { CrudPage } from '../../shared/CrudPage';
import type { RecordRow, WholesaleToday } from '../../shared/types';
import { wholesaleOrderPage } from './pages';
import { keepWholesaleOrders, orderId, orderRecord, wholesaleFuelRows } from './rows';
import { WholesaleSummary } from './WholesaleSummary';

export function WholesaleScreen({ compact }: { compact: boolean }) {
  const [report, setReport] = useState<WholesaleToday | null>(null);

  const fetchRows = useCallback(async () => {
    const [orders, today] = await Promise.all([
      api<RecordRow[]>(wholesaleOrderPage.api),
      api<WholesaleToday>('/api/wholesale-today'),
    ]);
    setReport(today);
    return orders;
  }, []);

  return (
    <CrudPage
      page={wholesaleOrderPage}
      compact={compact}
      searchColumns
      fetchRows={fetchRows}
      displayRows={wholesaleFuelRows}
      keepMatches={keepWholesaleOrders}
      groupBy={orderId}
      sharedLabels={['Customer name', 'Grand total (៛)', 'Order date']}
      recordForEdit={orderRecord}
      extra={report ? <WholesaleSummary report={report} compact={compact} /> : null}
    />
  );
}
