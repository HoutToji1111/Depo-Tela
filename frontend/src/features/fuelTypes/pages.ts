import type { PageConfig } from '../../shared/types';

export const fuelTypesPage: PageConfig = {
  title: 'Fuel types',
  api: '/api/fuel-types',
  columns: [
    ['name', 'Fuel type'],
  ],
  fields: [
    { key: 'name', label: 'Fuel type', type: 'text', required: true },
  ],
};
