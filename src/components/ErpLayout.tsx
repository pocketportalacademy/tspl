import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Truck,
  Boxes,
  Factory,
  Send,
  Shield,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { ErpModuleKey } from '../types/erp';

export type NavSectionKey = ErpModuleKey | 'user_access';

interface ErpLayoutProps {
  activeTab: NavSectionKey;
  onSelectTab: (tab: NavSectionKey) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  key: NavSectionKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'customers_sales', label: 'Customers & Sales', icon: Users },
  { key: 'suppliers_purchase', label: 'Suppliers & Purchase', icon: Truck },
  { key: 'inventory', label: 'Inventory', icon: Boxes },
  { key: 'production', label: 'Production', icon: Factory },
  { key: 'dispatch', label: 'Dispatch', icon: Send },
  { key: 'user_access', label: 'Staff Access', icon: Shield, adminOnly: true },
];

export function ErpLayout({ activeTab, onSelectTab, children }: ErpLayoutProps) {
  const { userProfile, isAdmin, hasAccess, signOut } = useErp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.adminOnly) return isAdmin;
    return hasAccess(item.key as ErpModuleKey);
  });

  const activeNavObj = visibleNav.find((i) => i.key === activeTab) || visibleNav[0];

  const handleSelect = (key: NavSectionKey) => {
    onSelectTab(key);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#0F213E] text-white shrink-0 border-r border-slate-800">
        <div className="px-5 py-5 border-b border-slate-800/90">
          <div className="flex items-center gap-3">
            <svg
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="2" y="2" width="32" height="32" rx="4" stroke="#94A3B8" strokeWidth="2" />
              <rect x="8" y="6" width="20" height="24" stroke="#FFFFFF" strokeWidth="2" />
              <line x1="18" y1="6" x2="18" y2="30" stroke="#94A3B8" strokeWidth="1.5" />
              <rect x="20" y="16" width="3" height="4" fill="#FFFFFF" />
            </svg>
            <div className="min-w-0">
              <div className="font-display text-base font-semibold tracking-tight text-white truncate">
                Trues Steels
              </div>
              <div className="text-[11px] text-slate-300 truncate">Pvt. Ltd. · Mini ERP</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors text-left cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1D3B68] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/90 space-y-3">
          <div className="text-xs">
            <div className="font-medium text-white truncate">{userProfile?.name}</div>
            <div className="text-slate-300 mt-0.5 truncate">
              {userProfile?.role === 'admin' ? 'Administrator' : 'Staff'} · {userProfile?.department}
            </div>
          </div>
          <a
            href="https://www.truessteels.com/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors"
          >
            <span>truessteels.com</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0F213E] text-white flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-display font-semibold text-base">Trues Steels ERP</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-300 hover:text-white rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelect(item.key)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors text-left ${
                      isActive
                        ? 'bg-[#1D3B68] text-white'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 h-14 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Trues Steels Pvt. Ltd.
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {activeNavObj?.label || 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600">
              <span className="font-medium text-slate-800">{userProfile?.email}</span>
              <span aria-hidden="true">·</span>
              <span className="uppercase tracking-wide font-mono text-[11px] text-[#0F213E] font-semibold">
                {userProfile?.role}
              </span>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
