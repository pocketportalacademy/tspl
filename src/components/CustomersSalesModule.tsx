import React, { useMemo, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  saveCustomer,
  deleteCustomer,
  saveSalesOrder,
  deleteSalesOrder,
} from '../services/erpService';
import { formatCurrencyINR, formatNumber, todayISO } from '../lib/validation';
import type { Customer, SalesOrder, SalesOrderStatus } from '../types/erp';
import { Modal } from './Modal';
import { StatusText } from './StatusText';

const ORDER_STATUSES: SalesOrderStatus[] = [
  'Pending',
  'Confirmed',
  'In Production',
  'Ready for Dispatch',
  'Dispatched',
];

export function CustomersSalesModule() {
  const { firebaseUser, isAdmin, customers, salesOrders, products } = useErp();
  const [subTab, setSubTab] = useState<'orders' | 'customers'>('orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Customer Modal state
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [custForm, setCustForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    gstNumber: '',
    city: '',
    address: '',
  });

  // Sales Order Modal state
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<SalesOrder | null>(null);
  const [viewingOrder, setViewingOrder] = useState<SalesOrder | null>(null);
  const [orderForm, setOrderForm] = useState({
    orderNumber: '',
    customerId: '',
    productId: '',
    quantity: '10',
    rate: '0',
    orderDate: todayISO(),
    deliveryDate: todayISO(),
    status: 'Confirmed' as SalesOrderStatus,
    notes: '',
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const finishedProducts = useMemo(
    () => products.filter((p) => p.category === 'Finished Good'),
    [products]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return salesOrders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q)
      );
    });
  }, [salesOrders, searchQuery, statusFilter]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
  }, [customers, searchQuery]);

  // Customer Handlers
  const openNewCustomer = () => {
    setEditingCustomer(null);
    setCustForm({
      name: '',
      contactPerson: '',
      phone: '',
      email: '',
      gstNumber: '',
      city: '',
      address: '',
    });
    setFormError('');
    setCustomerModalOpen(true);
  };

  const openEditCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setCustForm({
      name: c.name,
      contactPerson: c.contactPerson,
      phone: c.phone,
      email: c.email || '',
      gstNumber: c.gstNumber || '',
      city: c.city,
      address: c.address || '',
    });
    setFormError('');
    setCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!custForm.name.trim() || !custForm.contactPerson.trim() || !custForm.phone.trim() || !custForm.city.trim()) {
      setFormError('Company name, contact person, phone, and city are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await saveCustomer(firebaseUser.uid, custForm, editingCustomer?.id);
      setCustomerModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save customer.');
    } finally {
      setSaving(false);
    }
  };

  // Sales Order Handlers
  const openNewOrder = () => {
    const defaultCustomer = customers[0]?.id || '';
    const defaultProd = finishedProducts[0];
    setEditingOrder(null);
    setOrderForm({
      orderNumber: `SO-${Math.floor(2600 + Math.random() * 7000)}`,
      customerId: defaultCustomer,
      productId: defaultProd?.id || '',
      quantity: '10',
      rate: String(defaultProd?.standardRate ?? 0),
      orderDate: todayISO(),
      deliveryDate: todayISO(),
      status: 'Confirmed',
      notes: '',
    });
    setFormError('');
    setOrderModalOpen(true);
  };

  const openEditOrder = (o: SalesOrder) => {
    setEditingOrder(o);
    setOrderForm({
      orderNumber: o.orderNumber,
      customerId: o.customerId,
      productId: o.productId,
      quantity: String(o.quantity),
      rate: String(o.rate),
      orderDate: o.orderDate,
      deliveryDate: o.deliveryDate,
      status: o.status,
      notes: o.notes || '',
    });
    setFormError('');
    setOrderModalOpen(true);
  };

  const handleProductChange = (productId: string) => {
    const found = finishedProducts.find((p) => p.id === productId);
    setOrderForm((prev) => ({
      ...prev,
      productId,
      rate: found ? String(found.standardRate) : prev.rate,
    }));
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const customer = customers.find((c) => c.id === orderForm.customerId);
    const product = finishedProducts.find((p) => p.id === orderForm.productId);
    const qty = Number(orderForm.quantity);
    const rate = Number(orderForm.rate);

    if (!orderForm.orderNumber.trim() || !customer || !product) {
      setFormError('Order number, customer, and finished product are required.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Quantity must be greater than zero.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      await saveSalesOrder(
        firebaseUser.uid,
        {
          orderNumber: orderForm.orderNumber.trim(),
          customerId: customer.id,
          customerName: customer.name,
          productId: product.id,
          productName: product.name,
          quantity: qty,
          rate: Math.max(0, rate),
          totalAmount: qty * Math.max(0, rate),
          orderDate: orderForm.orderDate,
          deliveryDate: orderForm.deliveryDate,
          status: orderForm.status,
          notes: orderForm.notes,
        },
        editingOrder?.id
      );
      setOrderModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save sales order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Customers &amp; Sales Orders
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage client accounts and book steel door, frame, and window orders.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {subTab === 'orders' ? (
            <button
              type="button"
              onClick={openNewOrder}
              disabled={customers.length === 0 || finishedProducts.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Sales Order
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewCustomer}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Customer
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md w-fit">
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'orders'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sales Orders ({salesOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('customers')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'customers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Customers ({customers.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={subTab === 'orders' ? 'Search order, customer, product...' : 'Search customer, city...'}
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md w-64 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            />
          </div>

          {subTab === 'orders' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            >
              <option value="All">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Orders Table */}
      {subTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {customers.length === 0 || finishedProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              Add at least one customer and finished good product before creating a sales order.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4 text-right">Qty</th>
                    <th className="py-3 px-4 text-right">Rate</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4">Delivery</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredOrders.map((order) => {
                    const locked = order.status === 'Dispatched' && !isAdmin;
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0F213E] whitespace-nowrap">
                          {order.orderNumber}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {order.customerName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{order.productName}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                          {formatNumber(order.quantity)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatCurrencyINR(order.rate)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatCurrencyINR(order.totalAmount)}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {order.deliveryDate}
                        </td>
                        <td className="py-2.5 px-4">
                          <StatusText status={order.status} />
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingOrder(order)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                              title="View details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {!locked && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditOrder(order)}
                                  className="p-1.5 text-slate-500 hover:text-[#0F213E] hover:bg-slate-100 rounded cursor-pointer"
                                  title="Edit order"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteSalesOrder(order.id)}
                                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                                  title="Delete order"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-sm text-slate-500">
                        No matching sales orders found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Customers Table */}
      {subTab === 'customers' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Company Name</th>
                  <th className="py-3 px-4">Contact Person</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">GSTIN</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{c.name}</td>
                    <td className="py-2.5 px-4 text-slate-700">{c.contactPerson}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{c.phone}</td>
                    <td className="py-2.5 px-4 text-slate-700">{c.city}</td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                      {c.gstNumber || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingCustomer(c)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="View customer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCustomer(c)}
                          className="p-1.5 text-slate-500 hover:text-[#0F213E] hover:bg-slate-100 rounded cursor-pointer"
                          title="Edit customer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomer(c.id)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          title="Delete customer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                      No customers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Customer Add/Edit Modal */}
      <Modal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        title={editingCustomer ? 'Edit Customer' : 'Add Customer'}
      >
        <form onSubmit={handleSaveCustomer} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company Name *</label>
              <input
                type="text"
                required
                maxLength={120}
                value={custForm.name}
                onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Contact Person *</label>
              <input
                type="text"
                required
                maxLength={100}
                value={custForm.contactPerson}
                onChange={(e) => setCustForm({ ...custForm, contactPerson: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                maxLength={30}
                value={custForm.phone}
                onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                maxLength={160}
                value={custForm.email}
                onChange={(e) => setCustForm({ ...custForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                maxLength={80}
                value={custForm.city}
                onChange={(e) => setCustForm({ ...custForm, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GST Number</label>
              <input
                type="text"
                maxLength={20}
                value={custForm.gstNumber}
                onChange={(e) => setCustForm({ ...custForm, gstNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Site / Billing Address</label>
            <textarea
              rows={2}
              maxLength={250}
              value={custForm.address}
              onChange={(e) => setCustForm({ ...custForm, address: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCustomerModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Customer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer View Modal */}
      <Modal
        open={Boolean(viewingCustomer)}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer?.name || 'Customer Details'}
      >
        {viewingCustomer && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Contact Person</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingCustomer.contactPerson}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingCustomer.phone}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="text-slate-900 mt-0.5">{viewingCustomer.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">City</dt>
              <dd className="text-slate-900 mt-0.5">{viewingCustomer.city}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">GST Number</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingCustomer.gstNumber || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Address</dt>
              <dd className="text-slate-900 mt-0.5">{viewingCustomer.address || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* Sales Order Add/Edit Modal */}
      <Modal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        title={editingOrder ? `Edit Order ${editingOrder.orderNumber}` : 'Create Sales Order'}
      >
        <form onSubmit={handleSaveOrder} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Order Number *</label>
              <input
                type="text"
                required
                maxLength={40}
                value={orderForm.orderNumber}
                onChange={(e) => setOrderForm({ ...orderForm, orderNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status *</label>
              <select
                value={orderForm.status}
                onChange={(e) =>
                  setOrderForm({ ...orderForm, status: e.target.value as SalesOrderStatus })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Customer *</label>
              <select
                required
                value={orderForm.customerId}
                onChange={(e) => setOrderForm({ ...orderForm, customerId: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Finished Product *</label>
              <select
                required
                value={orderForm.productId}
                onChange={(e) => handleProductChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="">Select product...</option>
                {finishedProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.itemGroup}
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
                value={orderForm.quantity}
                onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit Rate (INR) *</label>
              <input
                type="number"
                min="0"
                required
                value={orderForm.rate}
                onChange={(e) => setOrderForm({ ...orderForm, rate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Order Date *</label>
              <input
                type="date"
                required
                value={orderForm.orderDate}
                onChange={(e) => setOrderForm({ ...orderForm, orderDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Delivery Date *</label>
              <input
                type="date"
                required
                value={orderForm.deliveryDate}
                onChange={(e) => setOrderForm({ ...orderForm, deliveryDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between text-sm">
            <span className="text-slate-600">Calculated Total Amount</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatCurrencyINR((Number(orderForm.quantity) || 0) * (Number(orderForm.rate) || 0))}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Specification Notes</label>
            <textarea
              rows={2}
              maxLength={400}
              value={orderForm.notes}
              onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setOrderModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Sales Order'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Sales Order View Modal */}
      <Modal
        open={Boolean(viewingOrder)}
        onClose={() => setViewingOrder(null)}
        title={viewingOrder ? `Order ${viewingOrder.orderNumber}` : 'Sales Order'}
      >
        {viewingOrder && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Customer</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingOrder.customerName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-1">
                <StatusText status={viewingOrder.status} />
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Product</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingOrder.productName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Quantity &amp; Rate</dt>
              <dd className="font-mono text-slate-900 mt-0.5">
                {viewingOrder.quantity} × {formatCurrencyINR(viewingOrder.rate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Total Value</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatCurrencyINR(viewingOrder.totalAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Order Date</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingOrder.orderDate}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Delivery Date</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingOrder.deliveryDate}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Notes</dt>
              <dd className="text-slate-700 mt-0.5">{viewingOrder.notes || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
