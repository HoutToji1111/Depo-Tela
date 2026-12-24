import type { PageConfig } from '../../shared/types';

export const wholesaleOrderPage: PageConfig = {
  title: 'Wholesale order',
  api: '/api/wholesale-orders',
  columns: [
    ['customerName', 'Customer name'],
    ['fuelType', 'Fuel type'],
    ['fuelCans', 'Fuel cans'],
    ['totalPay', 'Total (៛)'],
    ['grandTotal', 'Grand total (៛)'],
    ['orderDate', 'Order date'],
  ],
  fields: [
    { key: 'customerId', label: 'Customer name', type: 'select', source: 'wholesaleCustomers', required: true },
    { key: 'orderDate', label: 'Order date', type: 'date', required: true, today: true },
    { key: 'fuelType', label: 'Fuel type 1', type: 'select', source: 'fuelTypes', required: true },
    { key: 'fuelCans', label: 'Fuel cans 1', type: 'number', required: true },
    { key: 'liters', label: 'Liters 1', type: 'number', required: true, readOnly: true },
    { key: 'pricePerLiter', label: 'Price 1 per 30L (៛)', type: 'number', required: true, readOnly: true },
    { key: 'totalPay1', label: 'Total 1 (៛)', type: 'number', required: true, readOnly: true },
    { key: 'fuelType2', label: 'Fuel type 2', type: 'select', source: 'fuelTypes' },
    { key: 'fuelCans2', label: 'Fuel cans 2', type: 'number' },
    { key: 'liters2', label: 'Liters 2', type: 'number', readOnly: true },
    { key: 'pricePerLiter2', label: 'Price 2 per 30L (៛)', type: 'number', readOnly: true },
    { key: 'totalPay2', label: 'Total 2 (៛)', type: 'number', readOnly: true },
    { key: 'totalPay', label: 'Grand total (៛)', type: 'number', required: true, readOnly: true },
  ],
};
