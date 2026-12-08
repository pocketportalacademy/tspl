import React, { useMemo, useState } from 'react';
import { Plus, Search, Eye, Pencil, Trash2 } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  createProductWithInventory,
  updateInventoryAndProduct,
  deleteInventoryAndProduct,
} from '../services/erpService';
import { formatNumber } from '../lib/validation';
import {
  FINISHED_GOOD_GROUPS,
  RAW_MATERIAL_GROUPS,
  type InventoryItem,
  type ItemGroup,
  type ProductCategory,
} from '../types/erp';
import { Modal } from './Modal';
import { StatusText } from './StatusText';

export function InventoryModule() {
  const { firebaseUser, isAdmin, inventory, products } = useErp();
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProductCategory>('All');
  const [groupFilter, setGroupFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [viewingItem, setViewingItem] = useState<InventoryItem | null>(null);

  const [form, setForm] = useState({
    name: '',
    sku: '',
    category: 'Raw Material' as ProductCategory,
    itemGroup: 'MS Sheets' as ItemGroup,
    unit: 'Sheets',
    standardRate: '0',
    reorderLevel: '50',
    stockIn: '0',
    stockOut: '0',
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const groupOptions = useMemo(() => {
    if (categoryFilter === 'Raw Material') return [...RAW_MATERIAL_GROUPS];
    if (categoryFilter === 'Finished Good') return [...FINISHED_GOOD_GROUPS];
    return [...RAW_MATERIAL_GROUPS, ...FINISHED_GOOD_GROUPS];
  }, [categoryFilter]);

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inventory.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (groupFilter !== 'All' && item.itemGroup !== groupFilter) return false;
      if (!q) return true;
      return (
        item.itemName.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.itemGroup.toLowerCase().includes(q)
      );
    });
  }, [inventory, categoryFilter, groupFilter, searchQuery]);

  const summary = useMemo(() => {
    const raw = inventory.filter((i) => i.category === 'Raw Material');
    const finished = inventory.filter((i) => i.category === 'Finished Good');
    return {
      rawUnits: raw.reduce((s, i) => s + i.availableStock, 0),
      finishedUnits: finished.reduce((s, i) => s + i.availableStock, 0),
      lowStockCount: inventory.filter((i) => i.availableStock <= i.reorderLevel).length,
    };
  }, [inventory]);

  const openNewItem = () => {
    setEditingItem(null);
    setForm({
      name: '',
      sku: '',
      category: 'Raw Material',
      itemGroup: 'MS Sheets',
      unit: 'Sheets',
      standardRate: '0',
      reorderLevel: '50',
      stockIn: '0',
      stockOut: '0',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditItem = (item: InventoryItem) => {
    const linkedProd = products.find((p) => p.id === item.productId);
    setEditingItem(item);
    setForm({
      name: item.itemName,
      sku: item.sku,
      category: item.category,
      itemGroup: item.itemGroup,
      unit: item.unit,
      standardRate: String(linkedProd?.standardRate ?? 0),
      reorderLevel: String(item.reorderLevel),
      stockIn: String(item.stockIn),
      stockOut: String(item.stockOut),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleCategoryFormChange = (cat: ProductCategory) => {
    const defaultGrp = cat === 'Raw Material' ? RAW_MATERIAL_GROUPS[0] : FINISHED_GOOD_GROUPS[0];
    const defaultUnit = cat === 'Raw Material' ? 'Sheets' : 'Units';
    setForm((prev) => ({
      ...prev,
      category: cat,
      itemGroup: defaultGrp,
      unit: defaultUnit,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!form.name.trim() || !form.sku.trim() || !form.unit.trim()) {
      setFormError('Item name, SKU, and unit are required.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editingItem) {
        await updateInventoryAndProduct(firebaseUser.uid, editingItem, {
          itemName: form.name,
          sku: form.sku,
          unit: form.unit,
          stockIn: Number(form.stockIn) || 0,
          stockOut: Number(form.stockOut) || 0,
          reorderLevel: Number(form.reorderLevel) || 0,
          standardRate: Number(form.standardRate) || 0,
        });
      } else {
        await createProductWithInventory(firebaseUser.uid, {
          name: form.name,
          sku: form.sku,
          category: form.category,
          itemGroup: form.itemGroup,
          unit: form.unit,
          standardRate: Number(form.standardRate) || 0,
          reorderLevel: Number(form.reorderLevel) || 0,
          initialStock: Number(form.stockIn) || 0,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  const formGroupList =
    form.category === 'Raw Material' ? RAW_MATERIAL_GROUPS : FINISHED_GOOD_GROUPS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Stock-in, stock-out, and available balances across Raw Materials and Finished Goods.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewItem}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Inventory Item
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Raw Material Available</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {formatNumber(summary.rawUnits)} units
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Finished Goods Available</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {formatNumber(summary.finishedUnits)} units
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Items At or Below Reorder</div>
          <div className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums">
            {formatNumber(summary.lowStockCount)} items
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md w-fit">
          {(['All', 'Raw Material', 'Finished Good'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setCategoryFilter(tab);
                setGroupFilter('All');
              }}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'All' ? 'All Items' : `${tab}s`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item, SKU, group..."
              className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md w-60 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
            />
          </div>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
          >
            <option value="All">All Groups</option>
            {groupOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Item Name</th>
                <th className="py-3 px-4">Category · Group</th>
                <th className="py-3 px-4 text-right">Stock-In</th>
                <th className="py-3 px-4 text-right">Stock-Out</th>
                <th className="py-3 px-4 text-right">Available Stock</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredInventory.map((item) => {
                const isLow = item.availableStock <= item.reorderLevel;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#0F213E] whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{item.itemName}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {item.category} · <span className="font-medium text-slate-800">{item.itemGroup}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatNumber(item.stockIn)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatNumber(item.stockOut)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatNumber(item.availableStock)} {item.unit}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusText status={isLow ? 'Low Stock' : 'Nominal'} />
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingItem(item)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          title="View stock details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditItem(item)}
                          className="p-1.5 text-slate-500 hover:text-[#0F213E] hover:bg-slate-100 rounded cursor-pointer"
                          title="Edit stock"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => deleteInventoryAndProduct(item)}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                            title="Delete item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredInventory.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No inventory records match your filter.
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
        title={editingItem ? `Edit ${editingItem.sku}` : 'Add Inventory Item'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
              <select
                disabled={Boolean(editingItem)}
                value={form.category}
                onChange={(e) => handleCategoryFormChange(e.target.value as ProductCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                <option value="Raw Material">Raw Material</option>
                <option value="Finished Good">Finished Good</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Item Group *</label>
              <select
                disabled={Boolean(editingItem)}
                value={form.itemGroup}
                onChange={(e) => setForm({ ...form, itemGroup: e.target.value as ItemGroup })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              >
                {formGroupList.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Item Name *</label>
              <input
                type="text"
                required
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">SKU Code *</label>
              <input
                type="text"
                required
                maxLength={40}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit *</label>
              <input
                type="text"
                required
                maxLength={24}
                placeholder="Sheets / Units / Kg / Sets"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {editingItem ? 'Total Stock-In' : 'Opening Stock'}
              </label>
              <input
                type="number"
                min="0"
                required
                value={form.stockIn}
                onChange={(e) => setForm({ ...form, stockIn: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            {editingItem && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Total Stock-Out</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.stockOut}
                  onChange={(e) => setForm({ ...form, stockOut: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reorder Level</label>
              <input
                type="number"
                min="0"
                required
                value={form.reorderLevel}
                onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Standard Rate (INR)</label>
              <input
                type="number"
                min="0"
                required
                value={form.standardRate}
                onChange={(e) => setForm({ ...form, standardRate: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F213E]"
              />
            </div>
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
              {saving ? 'Saving...' : 'Save Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        open={Boolean(viewingItem)}
        onClose={() => setViewingItem(null)}
        title={viewingItem ? `${viewingItem.sku} — ${viewingItem.itemName}` : 'Inventory Item'}
      >
        {viewingItem && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Category</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingItem.category}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Item Group</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{viewingItem.itemGroup}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Stock-In</dt>
              <dd className="font-mono text-slate-900 mt-0.5">
                {formatNumber(viewingItem.stockIn)} {viewingItem.unit}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Stock-Out</dt>
              <dd className="font-mono text-slate-900 mt-0.5">
                {formatNumber(viewingItem.stockOut)} {viewingItem.unit}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Available Stock</dt>
              <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatNumber(viewingItem.availableStock)} {viewingItem.unit}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Reorder Threshold</dt>
              <dd className="font-mono text-slate-900 mt-0.5">
                {formatNumber(viewingItem.reorderLevel)} {viewingItem.unit}
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
