import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  writeBatch,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import { FIELD_LIMITS, generateDocId, sanitizeText } from '../lib/validation';
import type {
  Customer,
  Supplier,
  Product,
  InventoryItem,
  SalesOrder,
  PurchaseOrder,
  ProductionJob,
  DispatchRecord,
  ErpModuleKey,
  UserRole,
} from '../types/erp';

// --- Users & Permissions ---
export async function updateUserAccess(
  targetUid: string,
  payload: {
    name: string;
    department: string;
    role: UserRole;
    active: boolean;
    permissions: ErpModuleKey[];
  }
) {
  const ref = doc(db, 'users', targetUid);
  try {
    await updateDoc(ref, {
      name: sanitizeText(payload.name, FIELD_LIMITS.shortName.max),
      department: sanitizeText(payload.department, FIELD_LIMITS.department.max),
      role: payload.role,
      active: payload.active,
      permissions: payload.permissions.slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function deleteUserProfile(targetUid: string) {
  const ref = doc(db, 'users', targetUid);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${targetUid}`);
  }
}

// --- Customers ---
export async function saveCustomer(
  uid: string,
  data: Omit<Customer, 'id' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
) {
  const id = existingId || generateDocId('cust');
  const ref = doc(db, 'customers', id);
  const cleanPayload = {
    name: sanitizeText(data.name, FIELD_LIMITS.name.max),
    contactPerson: sanitizeText(data.contactPerson, FIELD_LIMITS.shortName.max),
    phone: sanitizeText(data.phone, FIELD_LIMITS.phone.max),
    email: sanitizeText(data.email || '', FIELD_LIMITS.email.max),
    gstNumber: sanitizeText(data.gstNumber || '', FIELD_LIMITS.gstNumber.max),
    city: sanitizeText(data.city, FIELD_LIMITS.city.max),
    address: sanitizeText(data.address || '', FIELD_LIMITS.address.max),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(ref, cleanPayload);
    } else {
      await setDoc(ref, {
        ...cleanPayload,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `customers/${id}`
    );
  }
}

export async function deleteCustomer(id: string) {
  try {
    await deleteDoc(doc(db, 'customers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customers/${id}`);
  }
}

// --- Suppliers ---
export async function saveSupplier(
  uid: string,
  data: Omit<Supplier, 'id' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
) {
  const id = existingId || generateDocId('sup');
  const ref = doc(db, 'suppliers', id);
  const cleanPayload = {
    name: sanitizeText(data.name, FIELD_LIMITS.name.max),
    contactPerson: sanitizeText(data.contactPerson, FIELD_LIMITS.shortName.max),
    phone: sanitizeText(data.phone, FIELD_LIMITS.phone.max),
    email: sanitizeText(data.email || '', FIELD_LIMITS.email.max),
    gstNumber: sanitizeText(data.gstNumber || '', FIELD_LIMITS.gstNumber.max),
    city: sanitizeText(data.city, FIELD_LIMITS.city.max),
    materialCategory: sanitizeText(data.materialCategory, FIELD_LIMITS.materialCategory.max),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(ref, cleanPayload);
    } else {
      await setDoc(ref, {
        ...cleanPayload,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `suppliers/${id}`
    );
  }
}

export async function deleteSupplier(id: string) {
  try {
    await deleteDoc(doc(db, 'suppliers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `suppliers/${id}`);
  }
}

// --- Products & Inventory (Synced) ---
export async function createProductWithInventory(
  uid: string,
  data: {
    name: string;
    sku: string;
    category: Product['category'];
    itemGroup: Product['itemGroup'];
    unit: string;
    standardRate: number;
    reorderLevel: number;
    initialStock: number;
  }
) {
  const productId = generateDocId('prod');
  const inventoryId = `inv_${productId}`;
  const batch = writeBatch(db);

  const prodRef = doc(db, 'products', productId);
  const invRef = doc(db, 'inventory', inventoryId);
  const safeInitial = Math.max(0, Number(data.initialStock) || 0);

  batch.set(prodRef, {
    name: sanitizeText(data.name, FIELD_LIMITS.name.max),
    sku: sanitizeText(data.sku, FIELD_LIMITS.sku.max),
    category: data.category,
    itemGroup: data.itemGroup,
    unit: sanitizeText(data.unit, FIELD_LIMITS.unit.max),
    standardRate: Math.max(0, Number(data.standardRate) || 0),
    reorderLevel: Math.max(0, Number(data.reorderLevel) || 0),
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(invRef, {
    productId,
    itemName: sanitizeText(data.name, FIELD_LIMITS.name.max),
    sku: sanitizeText(data.sku, FIELD_LIMITS.sku.max),
    category: data.category,
    itemGroup: data.itemGroup,
    unit: sanitizeText(data.unit, FIELD_LIMITS.unit.max),
    stockIn: safeInitial,
    stockOut: 0,
    availableStock: safeInitial,
    reorderLevel: Math.max(0, Number(data.reorderLevel) || 0),
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return productId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
  }
}

export async function updateInventoryAndProduct(
  uid: string,
  inventoryItem: InventoryItem,
  updates: {
    itemName: string;
    sku: string;
    unit: string;
    stockIn: number;
    stockOut: number;
    reorderLevel: number;
    standardRate?: number;
  }
) {
  const batch = writeBatch(db);
  const invRef = doc(db, 'inventory', inventoryItem.id);
  const prodRef = doc(db, 'products', inventoryItem.productId);

  const safeIn = Math.max(0, Number(updates.stockIn) || 0);
  const safeOut = Math.max(0, Number(updates.stockOut) || 0);
  const available = Math.max(0, safeIn - safeOut);

  batch.update(invRef, {
    itemName: sanitizeText(updates.itemName, FIELD_LIMITS.name.max),
    sku: sanitizeText(updates.sku, FIELD_LIMITS.sku.max),
    category: inventoryItem.category,
    itemGroup: inventoryItem.itemGroup,
    unit: sanitizeText(updates.unit, FIELD_LIMITS.unit.max),
    stockIn: safeIn,
    stockOut: safeOut,
    availableStock: available,
    reorderLevel: Math.max(0, Number(updates.reorderLevel) || 0),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });

  batch.update(prodRef, {
    name: sanitizeText(updates.itemName, FIELD_LIMITS.name.max),
    sku: sanitizeText(updates.sku, FIELD_LIMITS.sku.max),
    category: inventoryItem.category,
    itemGroup: inventoryItem.itemGroup,
    unit: sanitizeText(updates.unit, FIELD_LIMITS.unit.max),
    standardRate: Math.max(0, Number(updates.standardRate ?? 0)),
    reorderLevel: Math.max(0, Number(updates.reorderLevel) || 0),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inventory/${inventoryItem.id}`);
  }
}

export async function deleteInventoryAndProduct(inventoryItem: InventoryItem) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'inventory', inventoryItem.id));
  batch.delete(doc(db, 'products', inventoryItem.productId));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inventory/${inventoryItem.id}`);
  }
}

// --- Sales Orders ---
export async function saveSalesOrder(
  uid: string,
  data: Omit<SalesOrder, 'id' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
) {
  const id = existingId || generateDocId('so');
  const ref = doc(db, 'sales_orders', id);
  const qty = Math.max(1, Number(data.quantity) || 1);
  const rate = Math.max(0, Number(data.rate) || 0);
  const cleanPayload = {
    orderNumber: sanitizeText(data.orderNumber, FIELD_LIMITS.docNumber.max),
    customerId: data.customerId,
    customerName: sanitizeText(data.customerName, FIELD_LIMITS.name.max),
    productId: data.productId,
    productName: sanitizeText(data.productName, FIELD_LIMITS.name.max),
    quantity: qty,
    rate,
    totalAmount: qty * rate,
    orderDate: sanitizeText(data.orderDate, FIELD_LIMITS.date.max),
    deliveryDate: sanitizeText(data.deliveryDate, FIELD_LIMITS.date.max),
    status: data.status,
    notes: sanitizeText(data.notes || '', FIELD_LIMITS.notes.max),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(ref, cleanPayload);
    } else {
      await setDoc(ref, {
        ...cleanPayload,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `sales_orders/${id}`
    );
  }
}

export async function deleteSalesOrder(id: string) {
  try {
    await deleteDoc(doc(db, 'sales_orders', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sales_orders/${id}`);
  }
}

// --- Purchase Orders (Interconnected with Raw Material Inventory) ---
export async function savePurchaseOrder(
  uid: string,
  data: Omit<PurchaseOrder, 'id' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingOrder?: PurchaseOrder
) {
  const id = existingOrder?.id || generateDocId('po');
  const poRef = doc(db, 'purchase_orders', id);
  const invRef = doc(db, 'inventory', `inv_${data.materialId}`);

  const qty = Math.max(1, Number(data.quantity) || 1);
  const rate = Math.max(0, Number(data.rate) || 0);

  const shouldCreditInventory =
    data.receiptStatus === 'Received' &&
    (!existingOrder || existingOrder.receiptStatus === 'Ordered');

  try {
    await runTransaction(db, async (tx) => {
      let invExists = false;
      if (shouldCreditInventory) {
        const invSnap = await tx.get(invRef);
        invExists = invSnap.exists();
      }

      const cleanPayload = {
        poNumber: sanitizeText(data.poNumber, FIELD_LIMITS.docNumber.max),
        supplierId: data.supplierId,
        supplierName: sanitizeText(data.supplierName, FIELD_LIMITS.name.max),
        materialId: data.materialId,
        materialName: sanitizeText(data.materialName, FIELD_LIMITS.name.max),
        quantity: qty,
        rate,
        totalAmount: qty * rate,
        orderDate: sanitizeText(data.orderDate, FIELD_LIMITS.date.max),
        expectedDate: sanitizeText(data.expectedDate, FIELD_LIMITS.date.max),
        receiptStatus: data.receiptStatus,
        notes: sanitizeText(data.notes || '', FIELD_LIMITS.notes.max),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      if (existingOrder) {
        tx.update(poRef, cleanPayload);
      } else {
        tx.set(poRef, {
          ...cleanPayload,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
      }

      if (shouldCreditInventory && invExists) {
        tx.update(invRef, {
          stockIn: increment(qty),
          availableStock: increment(qty),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }
    });
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingOrder ? OperationType.UPDATE : OperationType.CREATE,
      `purchase_orders/${id}`
    );
  }
}

export async function deletePurchaseOrder(id: string) {
  try {
    await deleteDoc(doc(db, 'purchase_orders', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `purchase_orders/${id}`);
  }
}

// --- Production Jobs (Interconnected with Sales Orders & Finished Goods Inventory) ---
export async function saveProductionJob(
  uid: string,
  data: Omit<ProductionJob, 'id' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingJob?: ProductionJob
) {
  const id = existingJob?.id || generateDocId('job');
  const jobRef = doc(db, 'production_jobs', id);
  const soRef = doc(db, 'sales_orders', data.salesOrderId);
  const invRef = doc(db, 'inventory', `inv_${data.productId}`);

  const plannedQty = Math.max(1, Number(data.plannedQty) || 1);
  const actualQty = Math.max(0, Number(data.actualQty) || 0);

  const isNewlyCompleted =
    data.status === 'Completed' &&
    (!existingJob || existingJob.status !== 'Completed');

  try {
    await runTransaction(db, async (tx) => {
      const soSnap = await tx.get(soRef);
      let invExists = false;
      if (isNewlyCompleted && actualQty > 0) {
        const invSnap = await tx.get(invRef);
        invExists = invSnap.exists();
      }

      const cleanPayload = {
        jobNumber: sanitizeText(data.jobNumber, FIELD_LIMITS.docNumber.max),
        salesOrderId: data.salesOrderId,
        orderNumber: sanitizeText(data.orderNumber, FIELD_LIMITS.docNumber.max),
        customerName: sanitizeText(data.customerName, FIELD_LIMITS.name.max),
        productId: data.productId,
        productName: sanitizeText(data.productName, FIELD_LIMITS.name.max),
        plannedQty,
        actualQty,
        status: data.status,
        startDate: sanitizeText(data.startDate, FIELD_LIMITS.date.max),
        completionDate: sanitizeText(data.completionDate || '', FIELD_LIMITS.date.max),
        notes: sanitizeText(data.notes || '', FIELD_LIMITS.notes.max),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      if (existingJob) {
        tx.update(jobRef, cleanPayload);
      } else {
        tx.set(jobRef, {
          ...cleanPayload,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
      }

      // Sync Sales Order status
      if (soSnap.exists()) {
        const currentSoStatus = soSnap.data().status;
        if (isNewlyCompleted && currentSoStatus !== 'Dispatched') {
          tx.update(soRef, {
            status: 'Ready for Dispatch',
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          });
        } else if (
          data.status !== 'Completed' &&
          (currentSoStatus === 'Confirmed' || currentSoStatus === 'Pending')
        ) {
          tx.update(soRef, {
            status: 'In Production',
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Credit Finished Goods inventory upon job completion
      if (isNewlyCompleted && actualQty > 0 && invExists) {
        tx.update(invRef, {
          stockIn: increment(actualQty),
          availableStock: increment(actualQty),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }
    });
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      existingJob ? OperationType.UPDATE : OperationType.CREATE,
      `production_jobs/${id}`
    );
  }
}

export async function deleteProductionJob(id: string) {
  try {
    await deleteDoc(doc(db, 'production_jobs', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `production_jobs/${id}`);
  }
}

// --- Dispatch Management (Interconnected with Finished Goods Inventory & Sales Orders) ---
export async function saveDispatch(
  uid: string,
  data: Omit<DispatchRecord, 'id' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingDispatch?: DispatchRecord
) {
  const id = existingDispatch?.id || generateDocId('disp');
  const dispRef = doc(db, 'dispatches', id);
  const soRef = doc(db, 'sales_orders', data.salesOrderId);
  const invRef = doc(db, 'inventory', `inv_${data.productId}`);

  const dispatchedQty = Math.max(1, Number(data.dispatchedQty) || 1);
  const isNewDispatch = !existingDispatch;

  try {
    await runTransaction(db, async (tx) => {
      const soSnap = await tx.get(soRef);
      const invSnap = isNewDispatch ? await tx.get(invRef) : null;

      if (isNewDispatch && invSnap && invSnap.exists()) {
        const avail = Number(invSnap.data().availableStock) || 0;
        if (avail < dispatchedQty) {
          throw new Error(
            `INSUFFICIENT_STOCK: Available stock for ${data.productName} is ${avail}, cannot dispatch ${dispatchedQty}. Complete production or update inventory first.`
          );
        }
      }

      const cleanPayload = {
        dispatchNumber: sanitizeText(data.dispatchNumber, FIELD_LIMITS.docNumber.max),
        salesOrderId: data.salesOrderId,
        orderNumber: sanitizeText(data.orderNumber, FIELD_LIMITS.docNumber.max),
        customerName: sanitizeText(data.customerName, FIELD_LIMITS.name.max),
        productId: data.productId,
        productName: sanitizeText(data.productName, FIELD_LIMITS.name.max),
        dispatchedQty,
        dispatchDate: sanitizeText(data.dispatchDate, FIELD_LIMITS.date.max),
        vehicleNumber: sanitizeText(data.vehicleNumber, FIELD_LIMITS.vehicleNumber.max),
        driverName: sanitizeText(data.driverName || '', FIELD_LIMITS.shortName.max),
        deliveryStatus: data.deliveryStatus,
        notes: sanitizeText(data.notes || '', FIELD_LIMITS.notes.max),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      if (existingDispatch) {
        tx.update(dispRef, cleanPayload);
      } else {
        tx.set(dispRef, {
          ...cleanPayload,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
      }

      if (isNewDispatch && invSnap && invSnap.exists()) {
        tx.update(invRef, {
          stockOut: increment(dispatchedQty),
          availableStock: increment(-dispatchedQty),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }

      if (isNewDispatch && soSnap.exists()) {
        tx.update(soRef, {
          status: 'Dispatched',
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }
    });
    return id;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('INSUFFICIENT_STOCK:')) {
      throw err;
    }
    handleFirestoreError(
      err,
      existingDispatch ? OperationType.UPDATE : OperationType.CREATE,
      `dispatches/${id}`
    );
  }
}

export async function deleteDispatch(id: string) {
  try {
    await deleteDoc(doc(db, 'dispatches', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `dispatches/${id}`);
  }
}
