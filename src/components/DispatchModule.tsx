import React, { useMemo, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { saveDispatch, deleteDispatch } from '../services/erpService';
import { formatNumber, todayISO } from '../lib/validation';
import type { DeliveryStatus, DispatchRecord } from '../types/erp';
import { Modal } from './Modal';
import { StatusText } from './StatusText';

const DELIVERY_STATUSES: DeliveryStatus[] = ['In Transit', 'Delivered'];

export function DispatchModule() {
  const { firebaseUser, isAdmin, dispatches, salesOrders, inventory } = useErp();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDispatch, setEditingDispatch] = useState<DispatchRecord | null>(null);
  const [viewingDispatch, setViewingDispatch] = useState<DispatchRecord | null>(null);

  const [form, setForm] = useState({
    dispatchNumber: '',
    salesOrderId: '',
    dispatchedQty: '10',
    dispatchDate: todayISO(),
    vehicleNumber: '',
    driverName: '',
    deliveryStatus: 'In Transit' as DeliveryStatus,
    notes: '',
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Orders ready for dispatch (or editing current)
  const dispatchableOrders = useMemo(
    () =>
      salesOrders.filter(
        (o) =>
          o.status === 'Ready for Dispatch' ||
          o.status === 'Confirmed' ||
          o.status === 'In Production' ||
          (editingDispatch && o.id === editingDispatch.salesOrderId)
      ),
    [salesOrders, editingDispatch]
  );

  const selectedOrder = useMemo(
    () => salesOrders.find((o) => o.id === form.salesOrderId),
    [salesOrders, form.salesOrderId]
  );

  const selectedInventoryStock = useMemo(() => {
    if (!selectedOrder) return null;
    return inventory.find((i) => i.productId === selectedOrder.productId) || null;
  }, [inventory, selectedOrder]);

  const filteredDispatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dispatches.filter((d) => {
      if (statusFilter !== 'All' && d.deliveryStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        d.dispatchNumber.toLowerCase().includes(q) ||
        d.orderNumber.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.vehicleNumber.toLowerCase().includes(q)
      );
    });
  }, [dispatches, searchQuery, statusFilter]);

  const openNewDispatch = () => {
    const readyFirst =
      dispatchableOrders.find((o) => o.status === 'Ready for Dispatch') ||
      dispatchableOrders[0];
    setEditingDispatch(null);
    setForm({
      dispatchNumber: `DSP-${Math.floor(900 + Math.random() * 9000)}`,
      salesOrderId: readyFirst?.id || '',
      dispatchedQty: String(readyFirst?.quantity ?? 10),
      dispatchDate: todayISO(),
      vehicleNumber: '',
      driverName: '',
      deliveryStatus: 'In Transit',
      notes: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditDispatch = (d: DispatchRecord) => {
    setEditingDispatch(d);
    setForm({
      dispatchNumber: d.dispatchNumber,
      salesOrderId: d.salesOrderId,
      dispatchedQty: String(d.dispatchedQty),
      dispatchDate: d.dispatchDate,
      vehicleNumber: d.vehicleNumber,
      driverName: d.driverName || '',
      deliveryStatus: d.deliveryStatus,
      notes: d.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleOrderChange = (soId: string) => {
    const found = dispatchableOrders.find((o) => o.id === soId);
    setForm((prev) => ({
      ...prev,
      salesOrderId: soId,
      dispatchedQty: found ? String(found.quantity) : prev.dispatchedQty,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const so = salesOrders.find((o) => o.id === form.salesOrderId);
    const qty = Number(form.dispatchedQty);

    if (!form.dispatchNumber.trim() || !so || !form.vehicleNumber.trim()) {
      setFormError('Dispatch number, sales order, and vehicle number are required.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Dispatched quantity must be greater than zero.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      await saveDispatch(
        firebaseUser.uid,
        {
          dispatchNumber: form.dispatchNumber.trim(),
          salesOrderId: so.id,
          orderNumber: so.orderNumber,
          customerName: so.customerName,
          productId: so.productId,
          productName: so.productName,
          dispatchedQty: qty,
          dispatchDate: form.dispatchDate,
          vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
          driverName: form.driverName,
          deliveryStatus: form.deliveryStatus,
          notes: form.notes,
        },
        editingDispatch || undefined
      );
      setModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to record dispatch.';
      setFormError(msg.replace('INSUFFICIENT_STOCK: ', ''));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkDelivered = async (d: DispatchRecord) => {
    if (!firebaseUser || d.deliveryStatus === 'Delivered') return;
    await saveDispatch(
      firebaseUser.uid,
      {
        dispatchNumber: d.dispatchNumber,
        salesOrderId: d.salesOrderId,
        orderNumber: d.orderNumber,
        customerName: d.customerName,
        productId: d.productId,
        productName: d.productName,
        dispatchedQty: d.dispatchedQty,
        dispatchDate: d.dispatchDate,
        vehicleNumber: d.vehicleNumber,
        driverName: d.driverName || '',
        deliveryStatus: 'Delivered',
        notes: d.notes || '',
      },
      d
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Dispatch Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Dispatch completed orders, assign transport vehicles, and deduct finished goods stock.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewDispatch}
          disabled={dispatchableOrders.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Record Dispatch
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md w-fit">
          {(['All', ...DELIVERY_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dispatch #, SO #, vehicle..."
            className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md w-64 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
          />
        </div>
      </div>

      {/* Dispatches Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Dispatch #</th>
                <th className="py-3 px-4">Sales Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4 text-right">Dispatched Qty</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Dispatch Date</th>
                <th className="py-3 px-4">Delivery Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredDispatches.map((d) => {
                const locked = d.deliveryStatus === 'Delivered' && !isAdmin;
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0F213E] whitespace-nowrap">
                      {d.dispatchNumber}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {d.orderNumber}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {d.customerName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{d.productName}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatNumber(d.dispatchedQty)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {d.vehicleNumber}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {d.dispatchDate}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusText status={d.deliveryStatus} />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {d.deliveryStatus === 'In Transit' && (
                          <button
                            type="button"
                            onClick={() => handleMarkDelivered(d)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors cursor-pointer whitespace-nowrap mr-1"
                            title="Mark as Delivered"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Delivered
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewingDispatch(d)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="View dispatch"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {!locked && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditDispatch(d)}
                              className="p-1.5 text-slate-500 hover:text-[#0F213E] hover:bg-slate-100 rounded cursor-pointer"
                              title="Edit dispatch"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {(d.deliveryStatus !== 'Delivered' || isAdmin) && (
                              <button
                                type="button"
                                onClick={() => deleteDispatch(d.id)}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                                title="Delete dispatch"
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
              {filteredDispatches.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-sm text-slate-500">
                    No dispatches recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDispatch ? `Edit ${editingDispatch.dispatchNumber}` : 'Record Vehicle Dispatch'}
        subtitle="Creating a dispatch deducts Finished Goods stock and updates the Sales Order."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dispatch Number *
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={form.dispatchNumber}
                onChange={(e) => setForm({ ...form, dispatchNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Delivery Status *
              </label>
              <select
                value={form.deliveryStatus}
                onChange={(e) =>
                  setForm({ ...form, deliveryStatus: e.target.value as DeliveryStatus })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                {DELIVERY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Completed / Active Sales Order *
              </label>
              <select
                required
                disabled={Boolean(editingDispatch)}
                value={form.salesOrderId}
                onChange={(e) => handleOrderChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="">Select sales order...</option>
                {dispatchableOrders.map((so) => (
                  <option key={so.id} value={so.id}>
                    {so.orderNumber} ({so.status}) · {so.customerName} — {so.productName} ×{' '}
                    {so.quantity}
                  </option>
                ))}
              </select>
            </div>

            {selectedInventoryStock && !editingDispatch && (
              <div className="sm:col-span-2 p-2.5 bg-slate-50 border border-slate-200 rounded text-xs flex items-center justify-between">
                <span className="text-slate-600">
                  Available Finished Stock ({selectedInventoryStock.sku}):
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatNumber(selectedInventoryStock.availableStock)} {selectedInventoryStock.unit}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dispatched Qty *
              </label>
              <input
                type="number"
                min="1"
                required
                disabled={Boolean(editingDispatch)}
                value={form.dispatchedQty}
                onChange={(e) => setForm({ ...form, dispatchedQty: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dispatch Date *</label>
              <input
                type="date"
                required
                value={form.dispatchDate}
                onChange={(e) => setForm({ ...form, dispatchDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vehicle Number *
              </label>
              <input
                type="text"
                required
                maxLength={40}
                placeholder="e.g., MH-14-HG-4821"
                value={form.vehicleNumber}
                onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Driver Name</label>
              <input
                type="text"
                maxLength={100}
                value={form.driverName}
                onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Delivery / POD Notes</label>
            <textarea
              rows={2}
              maxLength={400}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Dispatch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        open={Boolean(viewingDispatch)}
        onClose={() => setViewingDispatch(null)}
        title={viewingDispatch ? `Dispatch ${viewingDispatch.dispatchNumber}` : 'Dispatch Details'}
      >
        {viewingDispatch && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Sales Order</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5">
                {viewingDispatch.orderNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Delivery Status</dt>
              <dd className="mt-1">
                <StatusText status={viewingDispatch.deliveryStatus} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Customer</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingDispatch.customerName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Product</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingDispatch.productName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Dispatched Quantity</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatNumber(viewingDispatch.dispatchedQty)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Dispatch Date</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingDispatch.dispatchDate}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Vehicle Number</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingDispatch.vehicleNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Driver Name</dt>
              <dd className="text-slate-900 mt-0.5">{viewingDispatch.driverName || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Notes</dt>
              <dd className="text-slate-700 mt-0.5">{viewingDispatch.notes || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
