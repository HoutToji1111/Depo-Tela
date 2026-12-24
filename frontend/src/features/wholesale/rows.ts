import type { RecordRow } from '../../shared/types';

export function orderId(row: RecordRow) {
  return Number(row.orderId ?? row.id);
}

export function orderRecord(orders: RecordRow[], row: RecordRow) {
  return orders.find((item) => item.id === orderId(row)) || row;
}

export function wholesaleFuelRows(orders: RecordRow[]) {
  const list: RecordRow[] = [];
  for (const order of orders) {
    list.push({
      ...order,
      id: order.id * 10 + 1,
      orderId: order.id,
      fuelType: order.fuelType,
      fuelCans: order.fuelCans,
      totalPay: order.totalPay1 ?? order.totalPay,
      grandTotal: order.totalPay,
    });
    if (order.fuelType2) {
      list.push({
        ...order,
        id: order.id * 10 + 2,
        orderId: order.id,
        fuelType: order.fuelType2,
        fuelCans: order.fuelCans2,
        totalPay: order.totalPay2,
        grandTotal: order.totalPay,
      });
    }
  }
  return list;
}

export function keepWholesaleOrders(rows: RecordRow[], match: (row: RecordRow) => boolean) {
  const orderIds = new Set(rows.filter(match).map((row) => orderId(row)));
  return rows.filter((row) => orderIds.has(orderId(row)));
}
