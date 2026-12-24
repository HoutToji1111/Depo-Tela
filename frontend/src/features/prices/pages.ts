import type { PageConfig, PageKey } from '../../shared/types';

export const vehiclePricePage: PageConfig = {
  title: 'Vehicle Customer Prices',
  api: '/api/vehicle-prices',
  columns: [
    ['fuelType', 'Fuel type'],
    ['pricePerLiter', 'Price per liter (៛)'],
    ['effectiveDate', 'Effective date'],
  ],
  fields: [
    { key: 'fuelType', label: 'Fuel type', type: 'select', source: 'fuelTypes', required: true },
    { key: 'pricePerLiter', label: 'Price per liter (៛)', type: 'number', required: true },
    { key: 'effectiveDate', label: 'Effective date', type: 'date', required: true, today: true },
  ],
};

export const wholesalePricePage: PageConfig = {
  title: 'Wholesale Prices',
  api: '/api/wholesale-prices',
  columns: [
    ['fuelType', 'Fuel type'],
    ['pricePerLiter', 'Price per 30L (៛)'],
    ['effectiveDate', 'Effective date'],
  ],
  fields: [
    { key: 'fuelType', label: 'Fuel type', type: 'select', source: 'fuelTypes', required: true },
    { key: 'pricePerLiter', label: 'Price per 30L (៛)', type: 'number', required: true },
    { key: 'effectiveDate', label: 'Effective date', type: 'date', required: true, today: true },
  ],
};

export const PRICE_NAV: PageKey[] = ['vehiclePrices', 'wholesalePrices'];

export function isPricePage(key: PageKey): key is 'vehiclePrices' | 'wholesalePrices' {
  return PRICE_NAV.includes(key);
}
