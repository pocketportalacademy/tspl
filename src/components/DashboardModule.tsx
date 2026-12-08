import React, { useMemo, useState } from 'react';
import { Database, ArrowRight, AlertTriangle } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { seedTruesSteelsSampleData } from '../services/seedService';
import { formatCurrencyINR, formatNumber } from '../lib/validation';
import { StatusText } from './StatusText';
import type { NavSectionKey } from './ErpLayout';

interface DashboardModuleProps {
  onNavigate: (tab: NavSectionKey) => void;
}

export function DashboardModule({ onNavigate }: DashboardModuleProps) {
  const {
    firebaseUser,
    isAdmin,
    isSeeded,
    dataLoading,
    salesOrders,
    purchaseOrders,
    inventory,
    productionJobs,
    dispatches,
    hasAccess,
  } = useErp();

  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState('');
  const [stockChartFilter, setStockChartFilter] = useState<'Raw Material' | 'Finished Good'>(
    'Raw Material'
  );

  const metrics = useMemo(() => {
    const totalSalesOrders = salesOrders.length;
    const totalSalesValue = salesOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const pendingOrders = salesOrders.filter(
      (o) => o.status === 'Pending' || o.status === 'Confirmed'
    ).length;
    const underProductionOrders = salesOrders.filter((o) => o.status === 'In Production').length;
    const activeJobs = productionJobs.filter((j) => j.status !== 'Completed').length;

    const rawItems = inventory.filter((i) => i.category === 'Raw Material');
    const finishedItems = inventory.filter((i) => i.category === 'Finished Good');

    const rawMaterialStock = rawItems.reduce((sum, i) => sum + (i.availableStock || 0), 0);
    const lowStockRawCount = rawItems.filter((i) => i.availableStock <= i.reorderLevel).length;
    const finishedGoodsStock = finishedItems.reduce((sum, i) => sum + (i.availableStock || 0), 0);

    const readyForDispatchOrders = salesOrders.filter(
      (o) => o.status === 'Ready for Dispatch'
    ).length;
    const inTransitDispatches = dispatches.filter((d) => d.deliveryStatus === 'In Transit').length;
    const pendingDispatches = readyForDispatchOrders + inTransitDispatches;

    return {
      totalSalesOrders,
      totalSalesValue,
      pendingOrders,
      underProductionOrders,
      activeJobs,
      rawMaterialStock,
      lowStockRawCount,
      finishedGoodsStock,
      pendingDispatches,
      readyForDispatchOrders,
      inTransitDispatches,
    };
  }, [salesOrders, productionJobs, inventory, dispatches]);

  const orderPipeline = useMemo(() => {
    const stages: { label: string; count: number; value: number; color: string }[] = [
      { label: 'Pending', count: 0, value: 0, color: '#D97706' },
      { label: 'Confirmed', count: 0, value: 0, color: '#2563EB' },
      { label: 'In Production', count: 0, value: 0, color: '#4F46E5' },
      { label: 'Ready for Dispatch', count: 0, value: 0, color: '#0F213E' },
      { label: 'Dispatched', count: 0, value: 0, color: '#16A34A' },
    ];
    for (const o of salesOrders) {
      const stage = stages.find((s) => s.label === o.status);
      if (stage) {
        stage.count += 1;
        stage.value += o.totalAmount || 0;
      }
    }
    const maxCount = Math.max(1, ...stages.map((s) => s.count));
    return { stages, maxCount };
  }, [salesOrders]);

  const filteredStock = useMemo(() => {
    const list = inventory.filter((i) => i.category === stockChartFilter);
    const maxVal = Math.max(1, ...list.map((i) => Math.max(i.availableStock, i.reorderLevel)));
    return { list, maxVal };
  }, [inventory, stockChartFilter]);

  const handleSeed = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    setSeedError('');
    try {
      await seedTruesSteelsSampleData(firebaseUser.uid);
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Failed to load sample data.');
    } finally {
      setSeeding(false);
    }
  };

  if (dataLoading && inventory.length === 0 && salesOrders.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-28 bg-white border border-slate-200 rounded-lg p-5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const isEmptyDb = inventory.length === 0 && salesOrders.length === 0 && purchaseOrders.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            Operations Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live manufacturing metrics across sales, inventory, production, and dispatch.
          </p>
        </div>

        {!isSeeded && isAdmin && (
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F213E] hover:bg-[#19335E] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-4 h-4" />
            <span>{seeding ? 'Loading Sample Data...' : 'Load Trues Steels Sample Data'}</span>
          </button>
        )}
      </div>

      {seedError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {seedError}
        </div>
      )}

      {isEmptyDb && !isAdmin && (
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-base font-semibold text-slate-900">No Records Yet</h2>
          <p className="mt-1 text-sm text-slate-600">
            Start adding inventory, customers, or orders from the left navigation, or ask your
            Administrator to load the Trues Steels demonstration dataset.
          </p>
        </div>
      )}

      {/* 6 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Sales Orders</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatNumber(metrics.totalSalesOrders)}
            </span>
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
              {formatCurrencyINR(metrics.totalSalesValue)}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Cumulative booked orders</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Pending Orders</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {formatNumber(metrics.pendingOrders)}
            </span>
            <span className="text-xs text-slate-500">Awaiting production</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Pending &amp; Confirmed orders</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Orders Under Production</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-[#0F213E] tabular-nums">
              {formatNumber(metrics.underProductionOrders)}
            </span>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {metrics.activeJobs} active jobs
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Shop-floor jobs in progress</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Raw Material Stock</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatNumber(metrics.rawMaterialStock)}
            </span>
            {metrics.lowStockRawCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                <AlertTriangle className="w-3.5 h-3.5" />
                {metrics.lowStockRawCount} low stock
              </span>
            ) : (
              <span className="text-xs text-emerald-700 font-medium">Levels nominal</span>
            )}
          </div>
          <div className="mt-2 text-xs text-slate-500">Sheets, sections, hinges &amp; locks</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Finished Goods Stock</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatNumber(metrics.finishedGoodsStock)}
            </span>
            <span className="text-xs text-slate-500">Doors, frames &amp; windows</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Ready units in warehouse</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Pending Dispatches</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-blue-800 tabular-nums">
              {formatNumber(metrics.pendingDispatches)}
            </span>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {metrics.readyForDispatchOrders} ready · {metrics.inTransitDispatches} transit
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">Awaiting loading or POD</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Sales Order Pipeline */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Sales Order Pipeline
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Order volume and value across manufacturing stages
              </p>
            </div>
            {hasAccess('customers_sales') && (
              <button
                type="button"
                onClick={() => onNavigate('customers_sales')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F213E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                View Sales
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-4">
            {orderPipeline.stages.map((stage) => {
              const pct = Math.round((stage.count / orderPipeline.maxCount) * 100);
              return (
                <div key={stage.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{stage.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {stage.count} orders · {formatCurrencyINR(stage.value)}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full rounded transition-all duration-300"
                      style={{
                        width: `${stage.count === 0 ? 0 : Math.max(6, pct)}%`,
                        backgroundColor: stage.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Inventory Stock vs Reorder Level */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Inventory Stock Levels
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Available stock compared with reorder level
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setStockChartFilter('Raw Material')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  stockChartFilter === 'Raw Material'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Raw Materials
              </button>
              <button
                type="button"
                onClick={() => setStockChartFilter('Finished Good')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  stockChartFilter === 'Finished Good'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Finished Goods
              </button>
            </div>
          </div>

          {filteredStock.list.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No {stockChartFilter.toLowerCase()} inventory items recorded yet.
            </div>
          ) : (
            <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
              {filteredStock.list.map((item) => {
                const availPct = Math.min(
                  100,
                  Math.round((item.availableStock / filteredStock.maxVal) * 100)
                );
                const reorderPct = Math.min(
                  100,
                  Math.round((item.reorderLevel / filteredStock.maxVal) * 100)
                );
                const isLow = item.availableStock <= item.reorderLevel;

                return (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800 truncate">
                        {item.itemGroup}
                      </span>
                      <span
                        className={`font-mono tabular-nums shrink-0 ${
                          isLow ? 'text-amber-700 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {formatNumber(item.availableStock)} {item.unit}
                      </span>
                    </div>
                    <div className="relative w-full h-2.5 bg-slate-100 rounded overflow-hidden">
                      <div
                        className={`h-full rounded ${
                          isLow ? 'bg-amber-600' : 'bg-[#0F213E]'
                        }`}
                        style={{ width: `${item.availableStock === 0 ? 0 : Math.max(4, availPct)}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-slate-400"
                        style={{ left: `${reorderPct}%` }}
                        title={`Reorder level: ${item.reorderLevel}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Sales Orders & Production Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Sales Orders</h2>
            {hasAccess('customers_sales') && (
              <button
                type="button"
                onClick={() => onNavigate('customers_sales')}
                className="text-xs font-medium text-[#0F213E] hover:underline cursor-pointer"
              >
                Manage
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-200">
            {salesOrders.slice(0, 5).map((so) => (
              <div key={so.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    <span className="font-mono text-xs text-slate-600 mr-2">{so.orderNumber}</span>
                    {so.customerName}
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {so.productName} · {so.quantity} units · Due {so.deliveryDate}
                  </div>
                </div>
                <StatusText status={so.status} />
              </div>
            ))}
            {salesOrders.length === 0 && (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                No sales orders recorded yet.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Active Production &amp; Dispatches</h2>
            {hasAccess('production') && (
              <button
                type="button"
                onClick={() => onNavigate('production')}
                className="text-xs font-medium text-[#0F213E] hover:underline cursor-pointer"
              >
                Production
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-200">
            {productionJobs.slice(0, 4).map((job) => (
              <div key={job.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    <span className="font-mono text-xs text-slate-600 mr-2">{job.jobNumber}</span>
                    {job.productName}
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {job.orderNumber} · {job.actualQty}/{job.plannedQty} units produced
                  </div>
                </div>
                <StatusText status={job.status} />
              </div>
            ))}
            {productionJobs.length === 0 && (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                No production jobs scheduled yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
