import React, { useMemo, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2, Check } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  saveSupplier,
  deleteSupplier,
  savePurchaseOrder,
  deletePurchaseOrder,
} from '../services/erpService';
import { formatCurrencyINR, formatNumber, todayISO } from '../lib/validation';
import type { PurchaseOrder, PurchaseReceiptStatus, Supplier } from '../types/erp';
import { Modal } from './Modal';
import { StatusText } from './StatusText';

const RECEIPT_STATUSES: PurchaseReceiptStatus[] = ['Ordered', 'Received', 'Cancelled'];

export function SuppliersPurchaseModule() {
  const { firebaseUser, isAdmin, suppliers, purchaseOrders, products } = useErp();
  const [subTab, setSubTab] = useState<'pos' | 'suppliers'>('pos');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Supplier Modal
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);
  const [viewingSup, setViewingSup] = useState<Supplier | null>(null);
  const [supForm, setSupForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    gstNumber: '',
    city: '',
    materialCategory: '',
  });

  // Purchase Order Modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [editingPo, setEditingPo] = useState<PurchaseOrder | null>(null);
  const [viewingPo, setViewingPo] = useState<PurchaseOrder | null>(null);
  const [poForm, setPoForm] = useState({
    poNumber: '',
    supplierId: '',
    materialId: '',
    quantity: '50',
    rate: '0',
    orderDate: todayISO(),
    expectedDate: todayISO(),
    receiptStatus: 'Ordered' as PurchaseReceiptStatus,
    notes: '',
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const rawMaterials = useMemo(
    () => products.filter((p) => p.category === 'Raw Material'),
    [products]
  );

  const filteredPos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return purchaseOrders.filter((po) => {
      if (statusFilter !== 'All' && po.receiptStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        po.materialName.toLowerCase().includes(q)
      );
    });
  }, [purchaseOrders, searchQuery, statusFilter]);

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.materialCategory.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q)
      );
    });
  }, [suppliers, searchQuery]);

  // Supplier handlers
  const openNewSupplier = () => {
    setEditingSup(null);
    setSupForm({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      gstNumber: '',
      city: '',
      materialCategory: 'MS Sheets & GI Sheets',
    });
    setFormError('');
    setSupModalOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSup(s);
    setSupForm({
      name: s.name,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email || '',
      gstNumber: s.gstNumber || '',
      city: s.city,
      materialCategory: s.materialCategory,
    });
    setFormError('');
    setSupModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (
      !supForm.name.trim() ||
      !supForm.contactPerson.trim() ||
      !supForm.phone.trim() ||
      !supForm.city.trim() ||
      !supForm.materialCategory.trim()
    ) {
      setFormError('Supplier name, contact person, phone, city, and material category are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await saveSupplier(firebaseUser.uid, supForm, editingSup?.id);
      setSupModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save supplier.');
    } finally {
      setSaving(false);
    }
  };

  // PO handlers
  const openNewPo = () => {
    const defaultSup = suppliers[0]?.id || '';
    const defaultMat = rawMaterials[0];
    setEditingPo(null);
    setPoForm({
      poNumber: `PO-${Math.floor(400 + Math.random() * 5000)}`,
      supplierId: defaultSup,
      materialId: defaultMat?.id || '',
      quantity: '50',
      rate: String(defaultMat?.standardRate ?? 0),
      orderDate: todayISO(),
      expectedDate: todayISO(),
      receiptStatus: 'Ordered',
      notes: '',
    });
    setFormError('');
    setPoModalOpen(true);
  };

  const openEditPo = (po: PurchaseOrder) => {
    setEditingPo(po);
    setPoForm({
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      materialId: po.materialId,
      quantity: String(po.quantity),
      rate: String(po.rate),
      orderDate: po.orderDate,
      expectedDate: po.expectedDate,
      receiptStatus: po.receiptStatus,
      notes: po.notes || '',
    });
    setFormError('');
    setPoModalOpen(true);
  };

  const handleMaterialChange = (matId: string) => {
    const found = rawMaterials.find((m) => m.id === matId);
    setPoForm((prev) => ({
      ...prev,
      materialId: matId,
      rate: found ? String(found.standardRate) : prev.rate,
    }));
  };

  const handleSavePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const supplier = suppliers.find((s) => s.id === poForm.supplierId);
    const material = rawMaterials.find((m) => m.id === poForm.materialId);
    const qty = Number(poForm.quantity);
    const rate = Number(poForm.rate);

    if (!poForm.poNumber.trim() || !supplier || !material) {
      setFormError('PO number, supplier, and raw material are required.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Quantity must be greater than zero.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      await savePurchaseOrder(
        firebaseUser.uid,
        {
          poNumber: poForm.poNumber.trim(),
          supplierId: supplier.id,
          supplierName: supplier.name,
          materialId: material.id,
          materialName: material.name,
          quantity: qty,
          rate: Math.max(0, rate),
          totalAmount: qty * Math.max(0, rate),
          orderDate: poForm.orderDate,
          expectedDate: poForm.expectedDate,
          receiptStatus: poForm.receiptStatus,
          notes: poForm.notes,
        },
        editingPo || undefined
      );
      setPoModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save purchase order.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkReceived = async (po: PurchaseOrder) => {
    if (!firebaseUser || po.receiptStatus !== 'Ordered') return;
    await savePurchaseOrder(
      firebaseUser.uid,
      {
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        materialId: po.materialId,
        materialName: po.materialName,
        quantity: po.quantity,
        rate: po.rate,
        totalAmount: po.totalAmount,
        orderDate: po.orderDate,
        expectedDate: po.expectedDate,
        receiptStatus: 'Received',
        notes: po.notes || '',
      },
      po
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Suppliers &amp; Purchase Orders
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage raw material suppliers and receive stock into inventory.
          </p>
        </div>
        <div className="shrink-0">
          {subTab === 'pos' ? (
            <button
              type="button"
              onClick={openNewPo}
              disabled={suppliers.length === 0 || rawMaterials.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Purchase Order
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewSupplier}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Supplier
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md w-fit">
          <button
            type="button"
            onClick={() => setSubTab('pos')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'pos'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Purchase Orders ({purchaseOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('suppliers')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'suppliers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Suppliers ({suppliers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={subTab === 'pos' ? 'Search PO, supplier, material...' : 'Search supplier, city...'}
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md w-64 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            />
          </div>
          {subTab === 'pos' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            >
              <option value="All">All Statuses</option>
              {RECEIPT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Purchase Orders Table */}
      {subTab === 'pos' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {suppliers.length === 0 || rawMaterials.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              Add at least one supplier and raw material item before creating a purchase order.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">PO #</th>
                    <th className="py-3 px-4">Supplier</th>
                    <th className="py-3 px-4">Raw Material</th>
                    <th className="py-3 px-4 text-right">Qty</th>
                    <th className="py-3 px-4 text-right">Rate</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4">Expected</th>
                    <th className="py-3 px-4">Receipt Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredPos.map((po) => {
                    const locked =
                      (po.receiptStatus === 'Received' || po.receiptStatus === 'Cancelled') &&
                      !isAdmin;
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0F213E] whitespace-nowrap">
                          {po.poNumber}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {po.supplierName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{po.materialName}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatNumber(po.quantity)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatCurrencyINR(po.rate)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatCurrencyINR(po.totalAmount)}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {po.expectedDate}
                        </td>
                        <td className="py-2.5 px-4">
                          <StatusText status={po.receiptStatus} />
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {po.receiptStatus === 'Ordered' && (
                              <button
                                type="button"
                                onClick={() => handleMarkReceived(po)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors cursor-pointer whitespace-nowrap mr-1"
                                title="Receive stock into Raw Material inventory"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Receive
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setViewingPo(po)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                              title="View PO"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {!locked && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditPo(po)}
                                  className="p-1.5 text-slate-500 hover:text-[#0F213E] hover:bg-slate-100 rounded cursor-pointer"
                                  title="Edit PO"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                {(po.receiptStatus !== 'Received' || isAdmin) && (
                                  <button
                                    type="button"
                                    onClick={() => deletePurchaseOrder(po.id)}
                                    className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                                    title="Delete PO"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredPos.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-sm text-slate-500">
                        No purchase orders found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Suppliers Table */}
      {subTab === 'suppliers' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Supplier Name</th>
                  <th className="py-3 px-4">Contact Person</th>
                  <th className="py-3 px-4">Materials Supplied</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredSuppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{s.name}</td>
                    <td className="py-2.5 px-4 text-slate-700">{s.contactPerson}</td>
                    <td className="py-2.5 px-4 text-slate-700">{s.materialCategory}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{s.phone}</td>
                    <td className="py-2.5 px-4 text-slate-700">{s.city}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingSup(s)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="View supplier"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditSupplier(s)}
                          className="p-1.5 text-slate-500 hover:text-[#0F213E] hover:bg-slate-100 rounded cursor-pointer"
                          title="Edit supplier"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSupplier(s.id)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          title="Delete supplier"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSuppliers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      No suppliers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Supplier Modal */}
      <Modal
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        title={editingSup ? 'Edit Supplier' : 'Add Supplier'}
      >
        <form onSubmit={handleSaveSupplier} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Supplier Name *</label>
              <input
                type="text"
                required
                maxLength={120}
                value={supForm.name}
                onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Contact Person *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={supForm.contactPerson}
                onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                maxLength={30}
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                maxLength={160}
                value={supForm.email}
                onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                maxLength={80}
                value={supForm.city}
                onChange={(e) => setSupForm({ ...supForm, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GST Number</label>
              <input
                type="text"
                maxLength={20}
                value={supForm.gstNumber}
                onChange={(e) => setSupForm({ ...supForm, gstNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Materials Supplied *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                placeholder="e.g., MS Sheets, GI Sheets, Hinges & Locks"
                value={supForm.materialCategory}
                onChange={(e) => setSupForm({ ...supForm, materialCategory: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setSupModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Supplier'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Supplier View Modal */}
      <Modal
        open={Boolean(viewingSup)}
        onClose={() => setViewingSup(null)}
        title={viewingSup?.name || 'Supplier Details'}
      >
        {viewingSup && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Contact Person</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingSup.contactPerson}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingSup.phone}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="text-slate-900 mt-0.5">{viewingSup.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">City</dt>
              <dd className="text-slate-900 mt-0.5">{viewingSup.city}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">GSTIN</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingSup.gstNumber || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Material Category</dt>
              <dd className="text-slate-900 mt-0.5">{viewingSup.materialCategory}</dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* PO Add/Edit Modal */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title={editingPo ? `Edit ${editingPo.poNumber}` : 'Create Purchase Order'}
        subtitle="Marking receipt status as Received automatically updates Raw Material inventory."
      >
        <form onSubmit={handleSavePo} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">PO Number *</label>
              <input
                type="text"
                required
                maxLength={40}
                value={poForm.poNumber}
                onChange={(e) => setPoForm({ ...poForm, poNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Receipt Status *</label>
              <select
                value={poForm.receiptStatus}
                onChange={(e) =>
                  setPoForm({
                    ...poForm,
                    receiptStatus: e.target.value as PurchaseReceiptStatus,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                {RECEIPT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Supplier *</label>
              <select
                required
                value={poForm.supplierId}
                onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Raw Material *</label>
              <select
                required
                value={poForm.materialId}
                onChange={(e) => handleMaterialChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="">Select raw material...</option>
                {rawMaterials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.itemGroup} ({m.unit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity *</label>
              <input
                type="number"
                min="1"
                required
                value={poForm.quantity}
                onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit Rate (INR) *</label>
              <input
                type="number"
                min="0"
                required
                value={poForm.rate}
                onChange={(e) => setPoForm({ ...poForm, rate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Order Date *</label>
              <input
                type="date"
                required
                value={poForm.orderDate}
                onChange={(e) => setPoForm({ ...poForm, orderDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Expected Date *</label>
              <input
                type="date"
                required
                value={poForm.expectedDate}
                onChange={(e) => setPoForm({ ...poForm, expectedDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between text-sm">
            <span className="text-slate-600">Purchase Total</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatCurrencyINR((Number(poForm.quantity) || 0) * (Number(poForm.rate) || 0))}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              maxLength={400}
              value={poForm.notes}
              onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPoModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Purchase Order'}
            </button>
          </div>
        </form>
      </Modal>

      {/* PO View Modal */}
      <Modal
        open={Boolean(viewingPo)}
        onClose={() => setViewingPo(null)}
        title={viewingPo ? `Purchase Order ${viewingPo.poNumber}` : 'Purchase Order'}
      >
        {viewingPo && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Supplier</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingPo.supplierName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-1">
                <StatusText status={viewingPo.receiptStatus} />
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Raw Material</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingPo.materialName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Quantity &amp; Rate</dt>
              <dd className="font-mono text-slate-900 mt-0.5">
                {viewingPo.quantity} × {formatCurrencyINR(viewingPo.rate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Total Amount</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatCurrencyINR(viewingPo.totalAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Order Date</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingPo.orderDate}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Expected Date</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingPo.expectedDate}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Notes</dt>
              <dd className="text-slate-700 mt-0.5">{viewingPo.notes || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
