import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Truck,
  Factory,
  XCircle,
} from 'lucide-react';

interface StatusTextProps {
  status: string;
}

export function StatusText({ status }: StatusTextProps) {
  const normalized = status.toLowerCase();

  if (
    normalized === 'completed' ||
    normalized === 'received' ||
    normalized === 'delivered' ||
    normalized === 'dispatched' ||
    normalized === 'nominal' ||
    normalized === 'active'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }

  if (
    normalized === 'confirmed' ||
    normalized === 'ready for dispatch' ||
    normalized === 'in transit'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded whitespace-nowrap">
        <Truck className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }

  if (normalized === 'in production' || normalized === 'in progress') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded whitespace-nowrap">
        <Factory className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }

  if (
    normalized === 'pending' ||
    normalized === 'ordered' ||
    normalized === 'planned' ||
    normalized === 'low stock'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded whitespace-nowrap">
        {normalized === 'low stock' ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Clock className="w-3.5 h-3.5 shrink-0" />
        )}
        {status}
      </span>
    );
  }

  if (normalized === 'cancelled' || normalized === 'inactive') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        {status}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded whitespace-nowrap">
      {status}
    </span>
  );
}
