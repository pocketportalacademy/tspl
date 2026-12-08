import React, { useMemo, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { saveProductionJob, deleteProductionJob } from '../services/erpService';
import { formatNumber, todayISO } from '../lib/validation';
import type { ProductionJob, ProductionStatus } from '../types/erp';
import { Modal } from './Modal';
import { StatusText } from './StatusText';

const JOB_STATUSES: ProductionStatus[] = ['Planned', 'In Progress', 'Completed'];

export function ProductionModule() {
  const { firebaseUser, isAdmin, productionJobs, salesOrders } = useErp();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<ProductionJob | null>(null);
  const [viewingJob, setViewingJob] = useState<ProductionJob | null>(null);

  const [form, setForm] = useState({
    jobNumber: '',
    salesOrderId: '',
    plannedQty: '10',
    actualQty: '0',
    status: 'Planned' as ProductionStatus,
    startDate: todayISO(),
    completionDate: '',
    notes: '',
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Confirmed and In Production sales orders eligible for production scheduling
  const eligibleSalesOrders = useMemo(
    () =>
      salesOrders.filter(
        (o) =>
          o.status === 'Confirmed' ||
          o.status === 'In Production' ||
          (editingJob && o.id === editingJob.salesOrderId)
      ),
    [salesOrders, editingJob]
  );

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return productionJobs.filter((j) => {
      if (statusFilter !== 'All' && j.status !== statusFilter) return false;
      if (!q) return true;
      return (
        j.jobNumber.toLowerCase().includes(q) ||
        j.orderNumber.toLowerCase().includes(q) ||
        j.customerName.toLowerCase().includes(q) ||
        j.productName.toLowerCase().includes(q)
      );
    });
  }, [productionJobs, searchQuery, statusFilter]);

  const openNewJob = () => {
    const firstConfirmed =
      eligibleSalesOrders.find((o) => o.status === 'Confirmed') || eligibleSalesOrders[0];
    setEditingJob(null);
    setForm({
      jobNumber: `JOB-${Math.floor(800 + Math.random() * 9000)}`,
      salesOrderId: firstConfirmed?.id || '',
      plannedQty: String(firstConfirmed?.quantity ?? 10),
      actualQty: '0',
      status: 'Planned',
      startDate: todayISO(),
      completionDate: '',
      notes: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditJob = (job: ProductionJob) => {
    setEditingJob(job);
    setForm({
      jobNumber: job.jobNumber,
      salesOrderId: job.salesOrderId,
      plannedQty: String(job.plannedQty),
      actualQty: String(job.actualQty),
      status: job.status,
      startDate: job.startDate,
      completionDate: job.completionDate || '',
      notes: job.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSalesOrderChange = (soId: string) => {
    const found = eligibleSalesOrders.find((o) => o.id === soId);
    setForm((prev) => ({
      ...prev,
      salesOrderId: soId,
      plannedQty: found ? String(found.quantity) : prev.plannedQty,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const so = salesOrders.find((o) => o.id === form.salesOrderId);
    const plannedQty = Number(form.plannedQty);
    const actualQty = Number(form.actualQty);

    if (!form.jobNumber.trim() || !so) {
      setFormError('Job number and confirmed sales order are required.');
      return;
    }
    if (!Number.isFinite(plannedQty) || plannedQty <= 0) {
      setFormError('Planned quantity must be greater than zero.');
      return;
    }
    if (form.status === 'Completed' && (!Number.isFinite(actualQty) || actualQty <= 0)) {
      setFormError('Enter actual produced quantity (> 0) before marking job Completed.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      await saveProductionJob(
        firebaseUser.uid,
        {
          jobNumber: form.jobNumber.trim(),
          salesOrderId: so.id,
          orderNumber: so.orderNumber,
          customerName: so.customerName,
          productId: so.productId,
          productName: so.productName,
          plannedQty,
          actualQty: Math.max(0, actualQty),
          status: form.status,
          startDate: form.startDate,
          completionDate:
            form.status === 'Completed'
              ? form.completionDate || todayISO()
              : form.completionDate,
          notes: form.notes,
        },
        editingJob || undefined
      );
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save production job.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickComplete = async (job: ProductionJob) => {
    if (!firebaseUser || job.status === 'Completed') return;
    const qtyToCredit = job.actualQty > 0 ? job.actualQty : job.plannedQty;
    await saveProductionJob(
      firebaseUser.uid,
      {
        jobNumber: job.jobNumber,
        salesOrderId: job.salesOrderId,
        orderNumber: job.orderNumber,
        customerName: job.customerName,
        productId: job.productId,
        productName: job.productName,
        plannedQty: job.plannedQty,
        actualQty: qtyToCredit,
        status: 'Completed',
        startDate: job.startDate,
        completionDate: todayISO(),
        notes: job.notes || '',
      },
      job
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Production Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Schedule manufacturing jobs from confirmed sales orders and credit finished goods on
            completion.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewJob}
          disabled={eligibleSalesOrders.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Production Job
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md w-fit">
          {(['All', ...JOB_STATUSES] as const).map((st) => (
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
            placeholder="Search job #, SO #, customer..."
            className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md w-64 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
          />
        </div>
      </div>

      {/* Jobs Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Job #</th>
                <th className="py-3 px-4">Sales Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4 text-right">Planned Qty</th>
                <th className="py-3 px-4 text-right">Actual Qty</th>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredJobs.map((job) => {
                const locked = job.status === 'Completed' && !isAdmin;
                return (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0F213E] whitespace-nowrap">
                      {job.jobNumber}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {job.orderNumber}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {job.customerName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{job.productName}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatNumber(job.plannedQty)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatNumber(job.actualQty)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {job.startDate}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusText status={job.status} />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {job.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => handleQuickComplete(job)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors cursor-pointer whitespace-nowrap mr-1"
                            title="Complete job and credit Finished Goods stock"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Complete
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewingJob(job)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="View job"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {!locked && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditJob(job)}
                              className="p-1.5 text-slate-500 hover:text-[#0F213E] hover:bg-slate-100 rounded cursor-pointer"
                              title="Edit job"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            {(job.status !== 'Completed' || isAdmin) && (
                              <button
                                type="button"
                                onClick={() => deleteProductionJob(job.id)}
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                                title="Delete job"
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
              {filteredJobs.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-sm text-slate-500">
                    No production jobs found. Confirm a sales order to schedule production.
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
        title={editingJob ? `Edit ${editingJob.jobNumber}` : 'Create Production Job'}
        subtitle="Marking status Completed automatically adds Actual Qty to Finished Goods inventory."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Job Number *</label>
              <input
                type="text"
                required
                maxLength={40}
                value={form.jobNumber}
                onChange={(e) => setForm({ ...form, jobNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProductionStatus })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                {JOB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Confirmed Sales Order *
              </label>
              <select
                required
                disabled={Boolean(editingJob)}
                value={form.salesOrderId}
                onChange={(e) => handleSalesOrderChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="">Select confirmed sales order...</option>
                {eligibleSalesOrders.map((so) => (
                  <option key={so.id} value={so.id}>
                    {so.orderNumber} · {so.customerName} ({so.productName} × {so.quantity})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Planned Qty *</label>
              <input
                type="number"
                min="1"
                required
                value={form.plannedQty}
                onChange={(e) => setForm({ ...form, plannedQty: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Actual Produced Qty</label>
              <input
                type="number"
                min="0"
                required
                value={form.actualQty}
                onChange={(e) => setForm({ ...form, actualQty: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Completion Date</label>
              <input
                type="date"
                value={form.completionDate}
                onChange={(e) => setForm({ ...form, completionDate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Shop-Floor Notes</label>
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
              {saving ? 'Saving...' : 'Save Production Job'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        open={Boolean(viewingJob)}
        onClose={() => setViewingJob(null)}
        title={viewingJob ? `Production Job ${viewingJob.jobNumber}` : 'Production Job'}
      >
        {viewingJob && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Sales Order</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5">{viewingJob.orderNumber}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-1">
                <StatusText status={viewingJob.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Customer</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingJob.customerName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Product</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingJob.productName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Planned Quantity</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{formatNumber(viewingJob.plannedQty)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Actual Quantity</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-0.5">{formatNumber(viewingJob.actualQty)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Start Date</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingJob.startDate}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Completion Date</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{viewingJob.completionDate || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Notes</dt>
              <dd className="text-slate-700 mt-0.5">{viewingJob.notes || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
