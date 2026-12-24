import type { RecordRow } from './types';
import { formatDate } from './dates';

export function riel(amount: number) {
  return `${amount.toLocaleString('en-US')} ៛`;
}

export function cellText(row: RecordRow, key: string) {
  if (key === 'pricePerLiter' || key === 'pricePerLiter2' || key === 'totalPay' || key === 'totalPay1' || key === 'totalPay2' || key === 'grandTotal') {
    if (row[key] == null || row[key] === '') return '';
    const amount = Number(row[key]);
    if (!Number.isFinite(amount)) return '';
    if ((key === 'pricePerLiter' || key === 'pricePerLiter2') && (row.customerType === 'wholesale' || row.fuelCans != null)) {
      return `${amount.toLocaleString('en-US')} ៛ / 30L`;
    }
    return `${amount.toLocaleString('en-US')} ៛`;
  }
  if (key === 'liters' || key === 'liters2') {
    if (row[key] == null || row[key] === '') return '';
    const amount = Number(row[key]);
    return Number.isFinite(amount) ? `${amount.toLocaleString('en-US')} L` : '';
  }
  if (key === 'fuelCans' || key === 'fuelCans2') {
    if (row[key] == null || row[key] === '') return '';
    const amount = Number(row[key]);
    if (!Number.isFinite(amount)) return '';
    return `${amount.toLocaleString('en-US')} can${amount === 1 ? '' : 's'}`;
  }
  if (key === 'saleDate' || key === 'effectiveDate' || key === 'orderDate') {
    return formatDate(row[key]);
  }
  if (key === 'role') return row.role === 'admin' ? 'Admin' : 'Operation';
  if (key === 'signIn') {
    if (row.google && row.hasPassword) return 'Google and password';
    if (row.google) return 'Google';
    return 'Password';
  }
  const value = row[key];
  return value == null ? '' : String(value);
}
