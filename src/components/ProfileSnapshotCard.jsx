import React, { useState } from 'react';
import {
  Pencil,
  Trash2,
  Plus,
  SlidersHorizontal,
  AlertTriangle,
  Check,
  TrendingDown,
  FileSearch,
  BellRing,
  X,
} from 'lucide-react';
import {
  computeProfileTotals,
  computeEMI,
  formatINR,
  formatShortINR,
  formatTenureMonths,
} from '../utils/financeMath';
import {
  estimateTaxSlab,
  MANUAL_SLAB_OPTIONS,
  formatSlabPercent,
} from '../utils/taxEstimator';

function InlineEditableRow({ label, value, sub, onSave, accentClass = 'text-white' }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value || 0));

  const commit = () => {
    const n = Math.max(0, Number(draft) || 0);
    onSave(n);
    setEditing(false);
  };

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/55 px-3 py-2.5 transition hover:border-white/20">
      <div className="min-w-0">
        <span className="block text-xs font-medium text-zinc-400">{label}</span>
        {sub && <span className="block text-[10px] text-zinc-600">{sub}</span>}
      </div>

      {editing ? (
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={0}
            step={500}
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="w-24 rounded-lg border border-emerald-400 bg-black px-2 py-1 text-right font-mono text-xs font-semibold text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={commit}
            className="rounded-lg bg-emerald-500 p-1 text-black cursor-pointer"
            aria-label="Save"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(String(value || 0));
            setEditing(true);
          }}
          className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-xs font-semibold tabular-nums transition hover:bg-white/[0.06] cursor-pointer"
          title="Click to edit"
        >
          <span className={accentClass}>{formatINR(value)}</span>
          <Pencil className="h-3 w-3 text-zinc-600 opacity-70 transition group-hover:text-emerald-400 group-hover:opacity-100" />
        </button>
      )}
    </div>
  );
}

export default function ProfileSnapshotCard({
  profile,
  setProfile,
  onSwitchToForm,
  onOpenStep,
  onCloseMobile,
  isMobileDrawer = false,
}) {
  const [addingLoan, setAddingLoan] = useState(false);
  const [newLoan, setNewLoan] = useState({
    type: 'Home',
    lender: 'State Bank of India (SBI)',
    principal: 3000000,
    annualRatePercent: 8.6,
    years: 15,
  });

  const totals = computeProfileTotals(profile);
  const slabEstimate = estimateTaxSlab(profile.takeHomeIncome, profile.taxRegime);
  const isAutoSlab = profile.taxSlabAuto !== false;

  const updateIncome = (val) => {
    setProfile((prev) => ({
      ...prev,
      takeHomeIncome: val,
      taxSlab:
        prev.taxSlabAuto !== false
          ? estimateTaxSlab(val, prev.taxRegime).rate
          : prev.taxSlab,
    }));
  };

  const setRegime = (regime) => {
    setProfile((prev) => ({
      ...prev,
      taxRegime: regime,
      taxSlab:
        prev.taxSlabAuto !== false
          ? estimateTaxSlab(prev.takeHomeIncome, regime).rate
          : prev.taxSlab,
    }));
  };

  const handleManualSlab = (rate) => {
    setProfile((prev) => ({
      ...prev,
      taxSlab: rate,
      taxSlabAuto: false,
    }));
  };

  const resetAutoSlab = () => {
    setProfile((prev) => ({
      ...prev,
      taxSlab: estimateTaxSlab(prev.takeHomeIncome, prev.taxRegime).rate,
      taxSlabAuto: true,
    }));
  };

  const removeLoan = (id) => {
    setProfile((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== id),
    }));
  };

  const saveNewLoan = () => {
    const p = Math.max(0, Number(newLoan.principal) || 0);
    const r = Math.max(0, Number(newLoan.annualRatePercent) || 0);
    const y = Math.max(0.1, Number(newLoan.years) || 1);
    if (p <= 0) return;
    const months = Math.round(y * 12);
    const emi = Math.round(computeEMI(p, r, months));
    setProfile((prev) => ({
      ...prev,
      loans: [
        ...prev.loans,
        {
          id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          type: newLoan.type,
          lender: newLoan.lender.trim() || 'Unspecified Lender',
          rateType: 'Floating',
          sanctionYear: 2026,
          occupancy: 'self-occupied',
          principal: p,
          annualRatePercent: r,
          remainingTenureYears: y,
          currentEmi: emi,
        },
      ],
    }));
    setAddingLoan(false);
  };

  // Allocation percentages for horizontal bar
  const denom = Math.max(totals.monthlyIncome, totals.totalOutflow, 1);
  const billsPct = (totals.bills / denom) * 100;
  const lifePct = (totals.lifestyleTotal / denom) * 100;
  const emiPct = (totals.totalEmi / denom) * 100;
  const leftPct = totals.monthlyLeft > 0 ? (totals.monthlyLeft / denom) * 100 : 0;

  return (
    <div className="rg-glass flex flex-col p-5">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-400">
            Live Snapshot
          </span>
          <h2 className="text-base font-bold text-white">Profile Summary</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSwitchToForm}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-zinc-200 transition hover:border-emerald-400/50 hover:text-white cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3 text-emerald-400" />
            Edit as form
          </button>
          {isMobileDrawer && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-full border border-white/15 p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Close snapshot"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Allocation Bar */}
      <div className="mb-4 rounded-xl border border-white/[0.08] bg-black/60 p-3">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Monthly Allocation
          </span>
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              totals.surplusStatus === 'negative'
                ? 'text-rose-400'
                : totals.surplusStatus === 'warning'
                ? 'text-amber-300'
                : 'text-emerald-400'
            }`}
          >
            {totals.monthlyLeft >= 0 ? 'Left ' : 'Deficit '}
            {formatINR(totals.monthlyLeft)}/mo
          </span>
        </div>

        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          {billsPct > 0 && (
            <div
              className="h-full bg-zinc-400 transition-all duration-300"
              style={{ width: `${billsPct}%` }}
              title={`Bills: ${formatINR(totals.bills)}`}
            />
          )}
          {lifePct > 0 && (
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${lifePct}%` }}
              title={`Lifestyle: ${formatINR(totals.lifestyleTotal)}`}
            />
          )}
          {emiPct > 0 && (
            <div
              className="h-full bg-rose-400 transition-all duration-300"
              style={{ width: `${emiPct}%` }}
              title={`EMIs: ${formatINR(totals.totalEmi)}`}
            />
          )}
          {leftPct > 0 && (
            <div
              className="h-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${leftPct}%` }}
              title={`Leftover: ${formatINR(totals.monthlyLeft)}`}
            />
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-zinc-400">
          <span className="flex items-center gap-1">
            <i className="h-2 w-2 rounded-full bg-zinc-400" />
            Bills {formatShortINR(totals.bills)}
          </span>
          <span className="flex items-center gap-1">
            <i className="h-2 w-2 rounded-full bg-amber-400" />
            Life {formatShortINR(totals.lifestyleTotal)}
          </span>
          <span className="flex items-center gap-1">
            <i className="h-2 w-2 rounded-full bg-rose-400" />
            EMIs {formatShortINR(totals.totalEmi)}
          </span>
          <span className="flex items-center gap-1 text-emerald-300">
            <i className="h-2 w-2 rounded-full bg-emerald-400" />
            Left {formatShortINR(Math.max(0, totals.monthlyLeft))}
          </span>
        </div>
      </div>

      {/* Click-to-edit Core Rows */}
      <div className="space-y-2">
        <InlineEditableRow
          label="Monthly Take-Home Income"
          value={profile.takeHomeIncome}
          onSave={updateIncome}
          accentClass="text-white"
        />
        <InlineEditableRow
          label="Household Bills & Groceries"
          value={profile.householdBills}
          onSave={(val) => setProfile((prev) => ({ ...prev, householdBills: val }))}
          accentClass="text-zinc-200"
        />
        <InlineEditableRow
          label="Dining, Travel & OTT"
          value={profile.diningSubscriptions}
          onSave={(val) => setProfile((prev) => ({ ...prev, diningSubscriptions: val }))}
          accentClass="text-amber-300"
        />
      </div>

      {/* Tax Regime & Auto-estimated Slab */}
      <div className="mt-3 rounded-xl border border-white/[0.08] bg-black/55 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-zinc-400">Tax Slab</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide ${
                  isAutoSlab
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-white/10 text-zinc-300'
                }`}
              >
                {isAutoSlab ? 'Auto-estimated' : 'Manual'}
              </span>
            </div>
            <span className="mt-0.5 block text-[10px] text-zinc-500">
              Annualized {formatShortINR(slabEstimate.annualIncome)} · post-tax pay reminder
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={profile.taxSlab}
              onChange={(e) => handleManualSlab(Number(e.target.value))}
              aria-label="Tax slab override"
              className="rounded-lg border border-white/15 bg-black px-2 py-1 font-mono text-xs font-semibold text-white focus:border-emerald-400 focus:outline-none"
            >
              {MANUAL_SLAB_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {!isAutoSlab && (
              <button
                type="button"
                onClick={resetAutoSlab}
                className="text-[10px] font-semibold text-emerald-400 hover:underline cursor-pointer"
                title={`Reset to auto (${formatSlabPercent(slabEstimate.rate)})`}
              >
                Auto
              </button>
            )}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
          <span className="text-[11px] font-medium text-zinc-400">Tax Regime</span>
          <div className="inline-flex rounded-full border border-white/12 bg-black p-0.5 text-[11px] font-semibold">
            {['new', 'old'].map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setRegime(reg)}
                className={`rounded-full px-3 py-0.5 capitalize transition cursor-pointer ${
                  profile.taxRegime === reg
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Loans & Credit Card */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Active Loans ({totals.loanSummaries.length})
          </span>
          <button
            type="button"
            onClick={() => setAddingLoan((s) => !s)}
            className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
          >
            <Plus className="h-3 w-3" /> Add loan
          </button>
        </div>

        {addingLoan && (
          <div className="mb-2.5 space-y-2 rounded-xl border border-emerald-500/30 bg-black p-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newLoan.type}
                onChange={(e) => setNewLoan((s) => ({ ...s, type: e.target.value }))}
                className="rounded-lg border border-white/15 bg-[#0e0e11] px-2 py-1.5 text-xs text-white"
              >
                <option value="Home">Home</option>
                <option value="Education">Education</option>
                <option value="Car">Car</option>
                <option value="Personal">Personal</option>
              </select>
              <input
                type="text"
                value={newLoan.lender}
                onChange={(e) => setNewLoan((s) => ({ ...s, lender: e.target.value }))}
                placeholder="Lender"
                className="rounded-lg border border-white/15 bg-[#0e0e11] px-2 py-1.5 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={0}
                step={50000}
                value={newLoan.principal}
                onChange={(e) => setNewLoan((s) => ({ ...s, principal: e.target.value }))}
                placeholder="Balance"
                className="rounded-lg border border-white/15 bg-[#0e0e11] px-2 py-1.5 font-mono text-xs text-white"
              />
              <input
                type="number"
                min={0}
                step={0.1}
                value={newLoan.annualRatePercent}
                onChange={(e) => setNewLoan((s) => ({ ...s, annualRatePercent: e.target.value }))}
                placeholder="Rate %"
                className="rounded-lg border border-white/15 bg-[#0e0e11] px-2 py-1.5 font-mono text-xs text-white"
              />
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={newLoan.years}
                onChange={(e) => setNewLoan((s) => ({ ...s, years: e.target.value }))}
                placeholder="Years"
                className="rounded-lg border border-white/15 bg-[#0e0e11] px-2 py-1.5 font-mono text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingLoan(false)}
                className="rounded-full px-3 py-1 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveNewLoan}
                className="rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-black hover:bg-emerald-400 cursor-pointer"
              >
                Save loan
              </button>
            </div>
          </div>
        )}

        {totals.loanSummaries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 bg-black/40 px-3 py-3 text-center text-[11px] text-zinc-500">
            No active loans added yet.
          </div>
        ) : (
          <div className="space-y-2">
            {totals.loanSummaries.map((loan) => (
              <div
                key={loan.id}
                className="rounded-xl border border-white/[0.08] bg-black/60 px-3 py-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-white">
                      {loan.type} Loan · {formatShortINR(loan.principal)}
                    </span>
                    <span className="block truncate text-[10px] text-zinc-500">
                      {loan.lender}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLoan(loan.id)}
                    className="rounded p-1 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                    aria-label={`Remove ${loan.type} loan`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-400 tabular-nums">
                  <span>{Number(loan.annualRatePercent).toFixed(2)}% p.a.</span>
                  <span>·</span>
                  <span>{formatTenureMonths(loan.remainingMonths)} left</span>
                  <span>·</span>
                  <span className="text-emerald-300">EMI {formatINR(loan.computedEmi)}/mo</span>
                </div>
                {loan.nonAmortizing && (
                  <p className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-rose-400">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    Provided EMI does not cover interest ({formatINR(loan.minInterestEmi)}/mo).
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Unpaid Card Balance pill */}
        {totals.cardRevolving > 0 && (
          <div className="mt-2 flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/[0.08] px-3 py-2 text-xs">
            <span className="font-medium text-rose-200">
              Unpaid Card Balance
              <span className="block font-mono text-[10px] text-rose-300/80">
                ≈ {formatINR(totals.annualCardCost)}/yr interest + GST
              </span>
            </span>
            <span className="font-mono font-semibold text-rose-300 tabular-nums">
              {formatINR(totals.cardRevolving)}
            </span>
          </div>
        )}
      </div>

      {/* Savings & FDs tiny summary */}
      <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px]">
        <div className="rounded-lg border border-white/[0.07] bg-black/40 px-2.5 py-2">
          <span className="block text-zinc-500">SAVINGS</span>
          <span className="text-zinc-200 tabular-nums">
            {formatShortINR(profile.assets?.savingsCash || 0)}
          </span>
        </div>
        <div className="rounded-lg border border-white/[0.07] bg-black/40 px-2.5 py-2">
          <span className="block text-zinc-500">FD & BONDS</span>
          <span className="text-zinc-200 tabular-nums">
            {formatShortINR((profile.assets?.fdAmount || 0) + (profile.assets?.bondAmount || 0))}
          </span>
        </div>
      </div>

      {/* Quick Action Shortcuts */}
      {profile.takeHomeIncome > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-1.5 border-t border-white/[0.08] pt-3">
          {totals.loanSummaries.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenStep('step-prepay')}
              className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <TrendingDown className="h-3.5 w-3.5" />
                See Prepayment Savings
              </span>
              <span>→</span>
            </button>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenStep('step-audit')}
              className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-zinc-200 transition hover:bg-white/10 cursor-pointer"
            >
              <FileSearch className="h-3 w-3 text-emerald-400" />
              Audit PDF
            </button>
            <button
              type="button"
              onClick={() => onOpenStep('step-updates')}
              className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-zinc-200 transition hover:bg-white/10 cursor-pointer"
            >
              <BellRing className="h-3 w-3 text-emerald-400" />
              Rule Alerts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
