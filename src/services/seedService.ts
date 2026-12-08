import { doc, getDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import type { ItemGroup, ProductCategory } from '../types/erp';

interface SeedProductSpec {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  itemGroup: ItemGroup;
  unit: string;
  standardRate: number;
  reorderLevel: number;
  stockIn: number;
  stockOut: number;
}

const SAMPLE_PRODUCTS: SeedProductSpec[] = [
  // Raw Materials (All 6 requested categories)
  {
    id: 'prod_rm_ms_sheet',
    name: 'CRCA MS Sheet 1.6mm (8x4 ft)',
    sku: 'RM-MS-16',
    category: 'Raw Material',
    itemGroup: 'MS Sheets',
    unit: 'Sheets',
    standardRate: 2850,
    reorderLevel: 80,
    stockIn: 420,
    stockOut: 145,
  },
  {
    id: 'prod_rm_gi_sheet',
    name: 'Galvanized Iron (GI) Sheet 1.2mm',
    sku: 'RM-GI-12',
    category: 'Raw Material',
    itemGroup: 'GI Sheets',
    unit: 'Sheets',
    standardRate: 3150,
    reorderLevel: 100,
    stockIn: 360,
    stockOut: 120,
  },
  {
    id: 'prod_rm_steel_sec',
    name: 'Hollow Steel Frame Section 40x60mm',
    sku: 'RM-SEC-4060',
    category: 'Raw Material',
    itemGroup: 'Steel Sections',
    unit: 'Meters',
    standardRate: 420,
    reorderLevel: 250,
    stockIn: 1400,
    stockOut: 480,
  },
  {
    id: 'prod_rm_hinges',
    name: 'SS 304 Heavy Duty Butt Hinges (4-inch)',
    sku: 'RM-HNG-304',
    category: 'Raw Material',
    itemGroup: 'Hinges',
    unit: 'Sets',
    standardRate: 340,
    reorderLevel: 150,
    stockIn: 620,
    stockOut: 190,
  },
  {
    id: 'prod_rm_locks',
    name: 'Mortise Panic & Deadbolt Lock Set',
    sku: 'RM-LCK-MB01',
    category: 'Raw Material',
    itemGroup: 'Locks',
    unit: 'Units',
    standardRate: 1450,
    reorderLevel: 60,
    stockIn: 240,
    stockOut: 85,
  },
  {
    id: 'prod_rm_other',
    name: 'Intumescent Fire Seal & Rockwool Infill',
    sku: 'RM-CMP-FR01',
    category: 'Raw Material',
    itemGroup: 'Other Components',
    unit: 'Units',
    standardRate: 680,
    reorderLevel: 120,
    stockIn: 180,
    stockOut: 95,
  },
  // Finished Goods (All 7 requested categories)
  {
    id: 'prod_fg_steel_door',
    name: 'Trues Heavy-Duty Security Steel Door',
    sku: 'FG-SD-101',
    category: 'Finished Good',
    itemGroup: 'Steel Doors',
    unit: 'Units',
    standardRate: 18500,
    reorderLevel: 15,
    stockIn: 88,
    stockOut: 52,
  },
  {
    id: 'prod_fg_metal_door',
    name: 'Flush Hollow Metal Door (Powder Coated)',
    sku: 'FG-MD-204',
    category: 'Finished Good',
    itemGroup: 'Metal Doors',
    unit: 'Units',
    standardRate: 14200,
    reorderLevel: 20,
    stockIn: 110,
    stockOut: 64,
  },
  {
    id: 'prod_fg_fire_door',
    name: '120-Min Fire Rated Steel Door (Double Leaf)',
    sku: 'FG-FD-120',
    category: 'Finished Good',
    itemGroup: 'Fire Rated Doors',
    unit: 'Units',
    standardRate: 32400,
    reorderLevel: 10,
    stockIn: 54,
    stockOut: 30,
  },
  {
    id: 'prod_fg_louver_door',
    name: 'Acoustic Louvered Steel Utility Door',
    sku: 'FG-LD-305',
    category: 'Finished Good',
    itemGroup: 'Louvered Doors',
    unit: 'Units',
    standardRate: 16800,
    reorderLevel: 10,
    stockIn: 40,
    stockOut: 22,
  },
  {
    id: 'prod_fg_steel_frame',
    name: 'Pressed GI Knock-Down Steel Frame',
    sku: 'FG-SF-401',
    category: 'Finished Good',
    itemGroup: 'Steel Frames',
    unit: 'Units',
    standardRate: 5400,
    reorderLevel: 30,
    stockIn: 190,
    stockOut: 115,
  },
  {
    id: 'prod_fg_casement_win',
    name: 'Powder-Coated Steel Casement Window',
    sku: 'FG-CW-502',
    category: 'Finished Good',
    itemGroup: 'Casement Windows',
    unit: 'Units',
    standardRate: 8900,
    reorderLevel: 18,
    stockIn: 72,
    stockOut: 38,
  },
  {
    id: 'prod_fg_vent_door',
    name: 'Industrial Steel Ventilation Door',
    sku: 'FG-VD-601',
    category: 'Finished Good',
    itemGroup: 'Ventilation Doors',
    unit: 'Units',
    standardRate: 15600,
    reorderLevel: 12,
    stockIn: 46,
    stockOut: 20,
  },
];

export async function seedTruesSteelsSampleData(uid: string): Promise<boolean> {
  const metaRef = doc(db, 'system_meta', 'seed_status');
  try {
    const existing = await getDoc(metaRef);
    if (existing.exists() && existing.data()?.seeded === true) {
      return false;
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    // 1. Products & Inventory
    for (const item of SAMPLE_PRODUCTS) {
      batch.set(doc(db, 'products', item.id), {
        name: item.name,
        sku: item.sku,
        category: item.category,
        itemGroup: item.itemGroup,
        unit: item.unit,
        standardRate: item.standardRate,
        reorderLevel: item.reorderLevel,
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'inventory', `inv_${item.id}`), {
        productId: item.id,
        itemName: item.name,
        sku: item.sku,
        category: item.category,
        itemGroup: item.itemGroup,
        unit: item.unit,
        stockIn: item.stockIn,
        stockOut: item.stockOut,
        availableStock: item.stockIn - item.stockOut,
        reorderLevel: item.reorderLevel,
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 2. Customers
    const customers = [
      {
        id: 'cust_apex_infra',
        name: 'Apex Metro Infrastructure Ltd.',
        contactPerson: 'Rajesh Kulkarni',
        phone: '+91 98204 51230',
        email: 'procurement@apexmetro.in',
        gstNumber: '27AABCA8941M1Z2',
        city: 'Pune',
        address: 'Plot 14, Hinjewadi Phase II, Pune 411057',
      },
      {
        id: 'cust_kaveri_hospitals',
        name: 'Kaveri Medicity & Diagnostics',
        contactPerson: 'Ananya Deshmukh',
        phone: '+91 98451 77412',
        email: 'projects@kaverimed.org',
        gstNumber: '29AAACK4512D1Z9',
        city: 'Bengaluru',
        address: '88 Outer Ring Road, Bellandur, Bengaluru 560103',
      },
      {
        id: 'cust_horizon_logistics',
        name: 'Horizon Industrial Warehousing',
        contactPerson: 'Vikramjit Singh',
        phone: '+91 98112 33094',
        email: 'ops@horizonwarehousing.com',
        gstNumber: '07AABCH1122K1Z4',
        city: 'Gurugram',
        address: 'Sector 18, IMT Manesar, Gurugram 122051',
      },
      {
        id: 'cust_shree_builders',
        name: 'Shreeji Commercial Towers',
        contactPerson: 'Mehul Patel',
        phone: '+91 98250 91204',
        email: 'supply@shreejitowers.in',
        gstNumber: '24AAACS7832N1Z7',
        city: 'Ahmedabad',
        address: 'SG Highway, Bodakdev, Ahmedabad 380054',
      },
    ];

    for (const c of customers) {
      batch.set(doc(db, 'customers', c.id), {
        name: c.name,
        contactPerson: c.contactPerson,
        phone: c.phone,
        email: c.email,
        gstNumber: c.gstNumber,
        city: c.city,
        address: c.address,
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 3. Suppliers
    const suppliers = [
      {
        id: 'sup_jindal_flat',
        name: 'Bharat Flat Steel Distributors',
        contactPerson: 'Suresh Agarwal',
        phone: '+91 98301 44510',
        email: 'sales@bharatflatsteel.in',
        gstNumber: '27AAACB3310P1Z1',
        city: 'Navi Mumbai',
        materialCategory: 'MS Sheets & GI Sheets',
      },
      {
        id: 'sup_metro_profiles',
        name: 'Deccan Structural Profiles Pvt. Ltd.',
        contactPerson: 'Karthik Rao',
        phone: '+91 98490 61209',
        email: 'dispatch@deccanprofiles.com',
        gstNumber: '36AAACD5590R1Z5',
        city: 'Hyderabad',
        materialCategory: 'Steel Sections',
      },
      {
        id: 'sup_dorma_hardware',
        name: 'Precision Architectural Hardware Co.',
        contactPerson: 'Nikhil Verma',
        phone: '+91 98180 22984',
        email: 'orders@precisionhardware.in',
        gstNumber: '07AAACP6642L1Z8',
        city: 'Noida',
        materialCategory: 'Hinges, Locks & Fire Seals',
      },
    ];

    for (const s of suppliers) {
      batch.set(doc(db, 'suppliers', s.id), {
        name: s.name,
        contactPerson: s.contactPerson,
        phone: s.phone,
        email: s.email,
        gstNumber: s.gstNumber,
        city: s.city,
        materialCategory: s.materialCategory,
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 4. Sales Orders
    const salesOrders = [
      {
        id: 'so_ts_2601',
        orderNumber: 'SO-2601',
        customerId: 'cust_apex_infra',
        customerName: 'Apex Metro Infrastructure Ltd.',
        productId: 'prod_fg_fire_door',
        productName: '120-Min Fire Rated Steel Door (Double Leaf)',
        quantity: 24,
        rate: 32400,
        totalAmount: 777600,
        orderDate: '2026-11-28',
        deliveryDate: '2026-12-14',
        status: 'Ready for Dispatch',
        notes: 'Metro concourse exit doors with panic bars.',
      },
      {
        id: 'so_ts_2602',
        orderNumber: 'SO-2602',
        customerId: 'cust_kaveri_hospitals',
        customerName: 'Kaveri Medicity & Diagnostics',
        productId: 'prod_fg_metal_door',
        productName: 'Flush Hollow Metal Door (Powder Coated)',
        quantity: 30,
        rate: 14200,
        totalAmount: 426000,
        orderDate: '2026-12-01',
        deliveryDate: '2026-12-18',
        status: 'In Production',
        notes: 'RAL 9010 pure white antimicrobial finish.',
      },
      {
        id: 'so_ts_2603',
        orderNumber: 'SO-2603',
        customerId: 'cust_horizon_logistics',
        customerName: 'Horizon Industrial Warehousing',
        productId: 'prod_fg_louver_door',
        productName: 'Acoustic Louvered Steel Utility Door',
        quantity: 16,
        rate: 16800,
        totalAmount: 268800,
        orderDate: '2026-12-04',
        deliveryDate: '2026-12-22',
        status: 'Confirmed',
        notes: 'Transformer bay ventilation doors.',
      },
      {
        id: 'so_ts_2604',
        orderNumber: 'SO-2604',
        customerId: 'cust_shree_builders',
        customerName: 'Shreeji Commercial Towers',
        productId: 'prod_fg_steel_frame',
        productName: 'Pressed GI Knock-Down Steel Frame',
        quantity: 60,
        rate: 5400,
        totalAmount: 324000,
        orderDate: '2026-12-06',
        deliveryDate: '2026-12-26',
        status: 'Pending',
        notes: 'Awaiting final site opening measurements.',
      },
      {
        id: 'so_ts_2605',
        orderNumber: 'SO-2605',
        customerId: 'cust_apex_infra',
        customerName: 'Apex Metro Infrastructure Ltd.',
        productId: 'prod_fg_steel_door',
        productName: 'Trues Heavy-Duty Security Steel Door',
        quantity: 18,
        rate: 18500,
        totalAmount: 333000,
        orderDate: '2026-11-20',
        deliveryDate: '2026-12-05',
        status: 'Dispatched',
        notes: 'Delivered to Depot Block B.',
      },
    ];

    for (const so of salesOrders) {
      batch.set(doc(db, 'sales_orders', so.id), {
        ...so,
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 5. Purchase Orders
    const purchaseOrders = [
      {
        id: 'po_ts_401',
        poNumber: 'PO-401',
        supplierId: 'sup_jindal_flat',
        supplierName: 'Bharat Flat Steel Distributors',
        materialId: 'prod_rm_gi_sheet',
        materialName: 'Galvanized Iron (GI) Sheet 1.2mm',
        quantity: 120,
        rate: 3100,
        totalAmount: 372000,
        orderDate: '2026-11-25',
        expectedDate: '2026-12-03',
        receiptStatus: 'Received',
        notes: 'Inspected thickness & zinc coating.',
      },
      {
        id: 'po_ts_402',
        poNumber: 'PO-402',
        supplierId: 'sup_dorma_hardware',
        supplierName: 'Precision Architectural Hardware Co.',
        materialId: 'prod_rm_locks',
        materialName: 'Mortise Panic & Deadbolt Lock Set',
        quantity: 80,
        rate: 1420,
        totalAmount: 113600,
        orderDate: '2026-12-05',
        expectedDate: '2026-12-12',
        receiptStatus: 'Ordered',
        notes: 'For upcoming Fire Rated Door batch.',
      },
    ];

    for (const po of purchaseOrders) {
      batch.set(doc(db, 'purchase_orders', po.id), {
        ...po,
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 6. Production Jobs
    const productionJobs = [
      {
        id: 'job_ts_801',
        jobNumber: 'JOB-801',
        salesOrderId: 'so_ts_2601',
        orderNumber: 'SO-2601',
        customerName: 'Apex Metro Infrastructure Ltd.',
        productId: 'prod_fg_fire_door',
        productName: '120-Min Fire Rated Steel Door (Double Leaf)',
        plannedQty: 24,
        actualQty: 24,
        status: 'Completed',
        startDate: '2026-11-29',
        completionDate: '2026-12-06',
        notes: 'Passed QC hinge alignment & powder coat cure check.',
      },
      {
        id: 'job_ts_802',
        jobNumber: 'JOB-802',
        salesOrderId: 'so_ts_2602',
        orderNumber: 'SO-2602',
        customerName: 'Kaveri Medicity & Diagnostics',
        productId: 'prod_fg_metal_door',
        productName: 'Flush Hollow Metal Door (Powder Coated)',
        plannedQty: 30,
        actualQty: 18,
        status: 'In Progress',
        startDate: '2026-12-03',
        completionDate: '',
        notes: 'Bending and welding complete; 12 units in coating booth.',
      },
    ];

    for (const job of productionJobs) {
      batch.set(doc(db, 'production_jobs', job.id), {
        ...job,
        createdBy: uid,
        updatedBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 7. Dispatches
    batch.set(doc(db, 'dispatches', 'disp_ts_901'), {
      dispatchNumber: 'DSP-901',
      salesOrderId: 'so_ts_2605',
      orderNumber: 'SO-2605',
      customerName: 'Apex Metro Infrastructure Ltd.',
      productId: 'prod_fg_steel_door',
      productName: 'Trues Heavy-Duty Security Steel Door',
      dispatchedQty: 18,
      dispatchDate: '2026-12-05',
      vehicleNumber: 'MH-14-HG-4821',
      driverName: 'Ramesh Jadhav',
      deliveryStatus: 'Delivered',
      notes: 'Signed POD received at Depot Gate 3.',
      createdBy: uid,
      updatedBy: uid,
      createdAt: now,
      updatedAt: now,
    });

    // 8. Sentinel doc
    batch.set(metaRef, {
      seeded: true,
      seededBy: uid,
      seededAt: now,
    });

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system_meta/seed_status');
  }
}
