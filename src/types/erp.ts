import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'staff';

export type ErpModuleKey =
  | 'dashboard'
  | 'customers_sales'
  | 'suppliers_purchase'
  | 'inventory'
  | 'production'
  | 'dispatch';

export const ALL_ERP_MODULES: { key: ErpModuleKey; label: string; description: string }[] = [
  { key: 'dashboard', label: 'Dashboard', description: 'View KPIs, stock summaries, and production charts' },
  { key: 'customers_sales', label: 'Customers & Sales', description: 'Manage customers and sales orders' },
  { key: 'suppliers_purchase', label: 'Suppliers & Purchase', description: 'Manage suppliers and raw material POs' },
  { key: 'inventory', label: 'Inventory', description: 'Manage raw materials, finished goods, and stock levels' },
  { key: 'production', label: 'Production', description: 'Schedule and complete manufacturing jobs' },
  { key: 'dispatch', label: 'Dispatch', description: 'Record dispatches and track vehicle deliveries' },
];

export const RAW_MATERIAL_GROUPS = [
  'MS Sheets',
  'GI Sheets',
  'Steel Sections',
  'Hinges',
  'Locks',
  'Other Components',
] as const;

export const FINISHED_GOOD_GROUPS = [
  'Steel Doors',
  'Metal Doors',
  'Fire Rated Doors',
  'Louvered Doors',
  'Steel Frames',
  'Casement Windows',
  'Ventilation Doors',
] as const;

export type RawMaterialGroup = (typeof RAW_MATERIAL_GROUPS)[number];
export type FinishedGoodGroup = (typeof FINISHED_GOOD_GROUPS)[number];
export type ItemGroup = RawMaterialGroup | FinishedGoodGroup;
export type ProductCategory = 'Raw Material' | 'Finished Good';

export type SalesOrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'In Production'
  | 'Ready for Dispatch'
  | 'Dispatched';

export type PurchaseReceiptStatus = 'Ordered' | 'Received' | 'Cancelled';
export type ProductionStatus = 'Planned' | 'In Progress' | 'Completed';
export type DeliveryStatus = 'In Transit' | 'Delivered';

export interface UserProfile {
  id: string;
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  department: string;
  permissions: ErpModuleKey[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Customer {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email?: string;
  gstNumber?: string;
  city: string;
  address?: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email?: string;
  gstNumber?: string;
  city: string;
  materialCategory: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  itemGroup: ItemGroup;
  unit: string;
  standardRate: number;
  reorderLevel: number;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InventoryItem {
  id: string;
  productId: string;
  itemName: string;
  sku: string;
  category: ProductCategory;
  itemGroup: ItemGroup;
  unit: string;
  stockIn: number;
  stockOut: number;
  availableStock: number;
  reorderLevel: number;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  productId: string;
  productName: string;
  quantity: number;
  rate: number;
  totalAmount: number;
  orderDate: string;
  deliveryDate: string;
  status: SalesOrderStatus;
  notes?: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  materialId: string;
  materialName: string;
  quantity: number;
  rate: number;
  totalAmount: number;
  orderDate: string;
  expectedDate: string;
  receiptStatus: PurchaseReceiptStatus;
  notes?: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProductionJob {
  id: string;
  jobNumber: string;
  salesOrderId: string;
  orderNumber: string;
  customerName: string;
  productId: string;
  productName: string;
  plannedQty: number;
  actualQty: number;
  status: ProductionStatus;
  startDate: string;
  completionDate?: string;
  notes?: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DispatchRecord {
  id: string;
  dispatchNumber: string;
  salesOrderId: string;
  orderNumber: string;
  customerName: string;
  productId: string;
  productName: string;
  dispatchedQty: number;
  dispatchDate: string;
  vehicleNumber: string;
  driverName?: string;
  deliveryStatus: DeliveryStatus;
  notes?: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
