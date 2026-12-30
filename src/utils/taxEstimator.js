/**
 * Single source of truth for Indian marginal income tax slab estimation.
 * FY 2026-27 (Income-tax Act, 2025 defaults for New Regime, classic slabs for Old Regime).
 * Rates exclude 4% Health & Education Cess (applied downstream where post-tax yield is computed).
 */
export const TAX_SLAB_CONFIG = {
  cessRate: 0.04,
  new: {
    label: 'New Regime',
    standardDeduction: 75000,
    brackets: [
      { max: 400000, rate: 0, label: '0%' },
      { max: 800000, rate: 0.05, label: '5%' },
      { max: 1200000, rate: 0.1, label: '10%' },
      { max: 1600000, rate: 0.15, label: '15%' },
      { max: 2000000, rate: 0.2, label: '20%' },
      { max: 2400000, rate: 0.25, label: '25%' },
      { max: Infinity, rate: 0.3, label: '30%' },
    ],
  },
  old: {
    label: 'Old Regime',
    standardDeduction: 50000,
    brackets: [
      { max: 250000, rate: 0, label: '0%' },
      { max: 500000, rate: 0.05, label: '5%' },
      { max: 1000000, rate: 0.2, label: '20%' },
      { max: Infinity, rate: 0.3, label: '30%' },
    ],
  },
};

export const MANUAL_SLAB_OPTIONS = [
  { label: '0%', value: 0 },
  { label: '5%', value: 0.05 },
  { label: '10%', value: 0.1 },
  { label: '15%', value: 0.15 },
  { label: '20%', value: 0.2 },
  { label: '25%', value: 0.25 },
  { label: '30%', value: 0.3 },
];

/**
 * Estimates marginal tax slab from monthly post-tax income.
 * Note: take-home pay is post-tax, so annualizing (monthlyIncome * 12) gives a conservative baseline
 * that users can manually override anytime.
 */
export function estimateTaxSlab(monthlyIncome, regime = 'new') {
  const income = Math.max(0, Number(monthlyIncome) || 0);
  const annual = income * 12;
  const regimeKey = regime === 'old' ? 'old' : 'new';
  const cfg = TAX_SLAB_CONFIG[regimeKey];

  if (annual <= 0) {
    return {
      rate: 0,
      label: '0%',
      annualIncome: 0,
      regime: regimeKey,
      effectiveWithCess: 0,
      note: 'Enter monthly income to estimate your marginal slab.',
    };
  }

  const taxableApprox = Math.max(0, annual - cfg.standardDeduction);
  const bracket =
    cfg.brackets.find((b) => taxableApprox <= b.max) ||
    cfg.brackets[cfg.brackets.length - 1];

  return {
    rate: bracket.rate,
    label: bracket.label,
    annualIncome: annual,
    taxableApprox,
    regime: regimeKey,
    effectiveWithCess: bracket.rate * (1 + TAX_SLAB_CONFIG.cessRate),
    note: 'Take-home pay is post-tax; this is an estimate from annualized income. Override anytime.',
  };
}

export function formatSlabPercent(rate) {
  const r = Number(rate);
  if (!Number.isFinite(r) || r <= 0) return '0%';
  return `${Math.round(r * 100)}%`;
}
