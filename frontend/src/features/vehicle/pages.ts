import type { PageConfig } from '../../shared/types';

export const vehicleSalesPage: PageConfig = {
  title: 'Vehicle',
  api: '/api/customer-trucks',
  columns: [
    ['plateNumber', 'Plate number'],
    ['customerName', 'Customer name'],
    ['driverName', 'Driver name'],
    ['fuelType', 'Fuel type'],
    ['liters', 'How many liters'],
    ['pricePerLiter', 'Price (៛)'],
    ['totalPay', 'Total pay (៛)'],
    ['saleDate', 'Sale date'],
  ],
  fields: [
    { key: 'plateNumber', label: 'Plate number', type: 'text', required: true },
    { key: 'customerId', label: 'Customer name', type: 'select', source: 'customers', required: true },
    { key: 'driverName', label: 'Driver name', type: 'text', required: true },
    { key: 'fuelType', label: 'Fuel type', type: 'select', source: 'fuelTypes', required: true },
    { key: 'liters', label: 'How many liters', type: 'number', required: true },
    { key: 'pricePerLiter', label: 'Price per liter (៛)', type: 'number', required: true, readOnly: true },
    { key: 'totalPay', label: 'Total pay (៛)', type: 'number', required: true, readOnly: true },
    { key: 'saleDate', label: 'Sale date', type: 'date', required: true, today: true },
  ],
};
