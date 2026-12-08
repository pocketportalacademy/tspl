export const FIELD_LIMITS = {
  id: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  name: { min: 1, max: 120 },
  shortName: { min: 1, max: 100 },
  email: { min: 3, max: 160 },
  phone: { min: 5, max: 30 },
  gstNumber: { max: 20 },
  city: { min: 1, max: 80 },
  address: { max: 250 },
  department: { min: 1, max: 80 },
  materialCategory: { min: 1, max: 80 },
  sku: { min: 2, max: 40 },
  unit: { min: 1, max: 24 },
  docNumber: { min: 3, max: 40 },
  date: { min: 10, max: 25 },
  vehicleNumber: { min: 3, max: 40 },
  notes: { max: 400 },
} as const;

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-IN').format(num || 0);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
