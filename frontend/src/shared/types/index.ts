export type Role = 'admin' | 'operation';

export type User = {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  hasPassword: boolean;
  google: boolean;
};

export type PriceOption = {
  fuelType: string;
  customerType: string;
  pricePerLiter: number;
};

export type Options = {
  fuelTypes: string[];
  customers: { id: number; label: string }[];
  wholesaleCustomers: { id: number; label: string }[];
  customerTypes: { id: string; label: string }[];
  prices: PriceOption[];
};

export type FieldType = 'text' | 'email' | 'date' | 'password' | 'select' | 'number';

export type Field = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  optionalOnEdit?: boolean;
  source?: string;
  today?: boolean;
  readOnly?: boolean;
};

export type PageKey = 'dashboard' | 'vehicleCustomers' | 'wholesaleCustomers' | 'wholesaleOrders' | 'fuelTypes' | 'vehiclePrices' | 'wholesalePrices' | 'customerTrucks' | 'historyVehicle' | 'historyWholesale' | 'accounts';

export type WholesaleToday = {
  date: string;
  orderCount: number;
  customerCount: number;
  totalLiters: number;
  totalCans: number;
  totalPay: number;
};

export type Dashboard = {
  date: string;
  today: {
    totalPay: number;
    vehicle: { saleCount: number; totalLiters: number; totalPay: number };
    wholesale: WholesaleToday;
  };
  counts: {
    vehicleCustomers: number;
    wholesaleCustomers: number;
    fuelTypes: number;
    vehiclePrices: number;
    wholesalePrices: number;
    vehicleSales: number;
    wholesaleOrders: number;
    accounts: number;
  };
  week: { day: string; vehicle: number; wholesale: number }[];
  prices: { fuelType: string; customerType: 'vehicle' | 'wholesale'; price: number }[];
  recent: { kind: 'vehicle' | 'wholesale'; id: number; customerName: string; detail: string; total: number; date: string }[];
};

export type PageConfig = {
  title: string;
  api: string;
  adminOnly?: boolean;
  accounts?: boolean;
  columns: [string, string, string?][];
  fields: Field[];
};

export type RecordRow = Record<string, unknown> & { id: number };
