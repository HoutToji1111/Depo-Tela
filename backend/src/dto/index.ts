import type { EntityDto } from '../types';

export const fuelTypeDto: EntityDto = {
  entity: 'fuel_type',
  table: 'fuel_types',
  select: 'SELECT t.* FROM fuel_types t',
  order: 't.name ASC',
  fields: [
    { key: 'name', column: 'name', type: 'string', required: true, max: 40, label: 'Fuel type' },
  ],
};

const customerFields: EntityDto['fields'] = [
  { key: 'fullName', column: 'full_name', type: 'string', required: true, max: 100, label: 'Full name' },
  { key: 'phone', column: 'phone', type: 'string', max: 30, label: 'Phone' },
  { key: 'address', column: 'address', type: 'string', max: 200, label: 'Address' },
  { key: 'customerType', column: 'customer_type', type: 'enum', required: true, values: ['vehicle', 'wholesale'], label: 'Customer type' },
];

export const vehicleCustomerDto: EntityDto = {
  entity: 'vehicle_customer',
  table: 'customers',
  select: 'SELECT t.* FROM customers t',
  filter: `t.customer_type = 'vehicle'`,
  order: 't.id DESC',
  fields: customerFields,
};

export const wholesaleCustomerDto: EntityDto = {
  entity: 'wholesale_customer',
  table: 'customers',
  select: 'SELECT t.* FROM customers t',
  filter: `t.customer_type = 'wholesale'`,
  order: 't.id DESC',
  fields: customerFields,
};

const priceFields: EntityDto['fields'] = [
  { key: 'fuelType', column: 'fuel_type', type: 'string', required: true, max: 40, label: 'Fuel type' },
  { key: 'customerType', column: 'customer_type', type: 'enum', required: true, values: ['vehicle', 'wholesale'], label: 'Customer type' },
  { key: 'pricePerLiter', column: 'price_per_liter', type: 'number', required: true, label: 'Price per liter (៛)' },
  { key: 'effectiveDate', column: 'effective_date', type: 'date', required: true, label: 'Effective date' },
];

export const vehiclePriceDto: EntityDto = {
  entity: 'vehicle_price',
  table: 'prices',
  select: 'SELECT t.* FROM prices t',
  filter: `t.customer_type = 'vehicle'`,
  order: 't.id DESC',
  fields: priceFields,
};

export const wholesalePriceDto: EntityDto = {
  entity: 'wholesale_price',
  table: 'prices',
  select: 'SELECT t.* FROM prices t',
  filter: `t.customer_type = 'wholesale'`,
  order: 't.id DESC',
  fields: [
    { key: 'fuelType', column: 'fuel_type', type: 'string', required: true, max: 40, label: 'Fuel type' },
    { key: 'customerType', column: 'customer_type', type: 'enum', required: true, values: ['vehicle', 'wholesale'], label: 'Customer type' },
    { key: 'pricePerLiter', column: 'price_per_liter', type: 'number', required: true, label: 'Price per 30L (៛)' },
    { key: 'effectiveDate', column: 'effective_date', type: 'date', required: true, label: 'Effective date' },
  ],
};

export const wholesaleOrderDto: EntityDto = {
  entity: 'wholesale_order',
  table: 'wholesale_orders',
  select: `SELECT t.*, c.full_name AS customer_name
           FROM wholesale_orders t
           JOIN customers c ON c.id = t.customer_id`,
  order: 't.id DESC',
  fields: [
    { key: 'customerId', column: 'customer_id', type: 'int', required: true, label: 'Customer name' },
    { key: 'fuelType', column: 'fuel_type', type: 'string', required: true, max: 40, label: 'Fuel type 1' },
    { key: 'fuelCans', column: 'fuel_cans', type: 'number', required: true, label: 'Fuel cans 1' },
    { key: 'liters', column: 'liters', type: 'number', required: true, label: 'Liters 1' },
    { key: 'pricePerLiter', column: 'price_per_liter', type: 'number', required: true, label: 'Price 1 per 30L (៛)' },
    { key: 'totalPay1', column: 'total_pay_1', type: 'number', required: true, label: 'Total 1 (៛)' },
    { key: 'fuelType2', column: 'fuel_type_2', type: 'string', max: 40, label: 'Fuel type 2' },
    { key: 'fuelCans2', column: 'fuel_cans_2', type: 'number', label: 'Fuel cans 2' },
    { key: 'liters2', column: 'liters_2', type: 'number', label: 'Liters 2' },
    { key: 'pricePerLiter2', column: 'price_per_liter_2', type: 'number', label: 'Price 2 per 30L (៛)' },
    { key: 'totalPay2', column: 'total_pay_2', type: 'number', label: 'Total 2 (៛)' },
    { key: 'totalPay', column: 'total_pay', type: 'number', required: true, label: 'Grand total (៛)' },
    { key: 'orderDate', column: 'order_date', type: 'date', required: true, label: 'Order date' },
  ],
  extra: [
    { key: 'customerName', column: 'customer_name' },
  ],
};

export const customerTruckDto: EntityDto = {
  entity: 'customer_truck',
  table: 'customer_trucks',
  select: `SELECT t.*, c.full_name AS customer_name, c.customer_type AS customer_type
           FROM customer_trucks t
           JOIN customers c ON c.id = t.customer_id`,
  order: 't.id DESC',
  fields: [
    { key: 'plateNumber', column: 'plate_number', type: 'string', required: true, max: 30, label: 'Plate number' },
    { key: 'customerId', column: 'customer_id', type: 'int', required: true, label: 'Customer name' },
    { key: 'driverName', column: 'driver_name', type: 'string', required: true, max: 100, label: 'Driver name' },
    { key: 'fuelType', column: 'fuel_type', type: 'string', required: true, max: 40, label: 'Fuel type' },
    { key: 'liters', column: 'liters', type: 'number', required: true, label: 'How many liters' },
    { key: 'pricePerLiter', column: 'price_per_liter', type: 'number', required: true, label: 'Price per liter (៛)' },
    { key: 'totalPay', column: 'total_pay', type: 'number', required: true, label: 'Total pay (៛)' },
    { key: 'saleDate', column: 'sale_date', type: 'date', required: true, label: 'Sale date' },
  ],
  extra: [
    { key: 'customerName', column: 'customer_name' },
    { key: 'customerType', column: 'customer_type' },
  ],
};
