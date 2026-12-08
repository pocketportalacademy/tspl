import React, { useEffect, useState } from 'react';
import { ErpProvider, useErp } from './context/ErpContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { ErpLayout, type NavSectionKey } from './components/ErpLayout';
import { DashboardModule } from './components/DashboardModule';
import { CustomersSalesModule } from './components/CustomersSalesModule';
import { SuppliersPurchaseModule } from './components/SuppliersPurchaseModule';
import { InventoryModule } from './components/InventoryModule';
import { ProductionModule } from './components/ProductionModule';
import { DispatchModule } from './components/DispatchModule';
import { UserAccessModule } from './components/UserAccessModule';
import type { ErpModuleKey } from './types/erp';

const MODULE_ORDER: ErpModuleKey[] = [
  'dashboard',
  'customers_sales',
  'suppliers_purchase',
  'inventory',
  'production',
  'dispatch',
];

function ErpWorkspace() {
  const { hasAccess, isAdmin } = useErp();
  const [activeTab, setActiveTab] = useState<NavSectionKey>('dashboard');

  useEffect(() => {
    if (activeTab === 'user_access') {
      if (!isAdmin) {
        const firstAllowed = MODULE_ORDER.find((m) => hasAccess(m));
        if (firstAllowed) setActiveTab(firstAllowed);
      }
      return;
    }

    if (!hasAccess(activeTab)) {
      const firstAllowed = MODULE_ORDER.find((m) => hasAccess(m));
      if (firstAllowed) setActiveTab(firstAllowed);
    }
  }, [activeTab, hasAccess, isAdmin]);

  const anyAccess = MODULE_ORDER.some((m) => hasAccess(m)) || isAdmin;

  if (!anyAccess) {
    return (
      <ErpLayout activeTab={activeTab} onSelectTab={setActiveTab}>
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center max-w-lg mx-auto mt-8">
          <h2 className="text-lg font-semibold text-slate-900">No Modules Assigned</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your account does not currently have operational module permissions. Please ask your
            Trues Steels Administrator to assign module access.
          </p>
        </div>
      </ErpLayout>
    );
  }

  return (
    <ErpLayout activeTab={activeTab} onSelectTab={setActiveTab}>
      {activeTab === 'dashboard' && hasAccess('dashboard') && (
        <DashboardModule onNavigate={setActiveTab} />
      )}
      {activeTab === 'customers_sales' && hasAccess('customers_sales') && (
        <CustomersSalesModule />
      )}
      {activeTab === 'suppliers_purchase' && hasAccess('suppliers_purchase') && (
        <SuppliersPurchaseModule />
      )}
      {activeTab === 'inventory' && hasAccess('inventory') && <InventoryModule />}
      {activeTab === 'production' && hasAccess('production') && <ProductionModule />}
      {activeTab === 'dispatch' && hasAccess('dispatch') && <DispatchModule />}
      {activeTab === 'user_access' && isAdmin && <UserAccessModule />}
    </ErpLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <AuthGate>
          <ErpWorkspace />
        </AuthGate>
      </ErpProvider>
    </ErrorBoundary>
  );
}
