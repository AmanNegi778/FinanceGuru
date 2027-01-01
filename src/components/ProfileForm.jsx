import React, { useRef, useState } from 'react';
import {
  Upload,
  Download,
  Plus,
  Trash2,
  Home,
  GraduationCap,
  Wallet,
  Car,
  HeartPulse,
  ShieldCheck,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  computeEMI,
  computeProfileTotals,
  formatINR,
} from '../utils/financeMath';
import {
  estimateTaxSlab,
  MANUAL_SLAB_OPTIONS,
} from '../utils/taxEstimator';
import { parseBankStatementCSV } from '../utils/financeEngine';
import { SAMPLE_BANK_CSV } from '../data/mockData';

const QUICK_INCOME = [25000, 35000, 50000, 80000, 100000, 150000];
const QUICK_BILLS = [10000, 15000, 20000, 35000, 50000];
const QUICK_LIFESTYLE = [3000, 5000, 10000, 15000];
const QUICK_ASSET = [0, 50000, 100000, 300000, 500000];

const LOAN_PRESETS = [
  { type: 'Home', label: 'Home Loan', icon: Home, principal: 3500000, annualRatePercent: 8.6, remainingTenureYears: 15, lender: 'State Bank of India (SBI)' },
  { type: 'Education', label: 'Education', icon: GraduationCap, principal: 800000, annualRatePercent: 10.5, remainingTenureYears: 7, lender: 'Bharat Trust NBFC (Demo)' },
  { type: 'Personal', label: 'Personal', icon: Wallet, principal: 300000, annualRatePercent: 12.5, remainingTenureYears: 3, lender: 'HDFC Bank' },
  { type: 'Car', label: 'Car Loan', icon: Car, principal: 600000, annualRatePercent: 9.2, remainingTenureYears: 5, lender: 'ICICI Bank' },
];

function chipLabel(val) {
  if (val === 0) return '₹0';
  if (val >= 100000) return `₹${val / 100000}L`;
  return `₹${val / 1000}K`;
}

function Presets({ values, current, onPick }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onPick(v)}
          className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition cursor-pointer ${
            current === v
              ? 'border-emerald-400 bg-emerald-500 text-black font-semibold'
              : 'border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:text-white'
          }`}
        >
          {chipLabel(v)}
        </button>
      ))}
    </div>
  );
}

/**
 * Compact "Edit as form" view synced to the exact same profile state object as GuidedChatIntake.
 */
export default function ProfileForm({ profile, setProfile, onDone, onClearAll }) {
  const fileRef = useRef(null);
  const [csvStatus, setCsvStatus] = useState(null);
  const totals = computeProfileTotals(profile);
  const autoEst = estimateTaxSlab(profile.takeHomeIncome, profile.taxRegime);
  const isAuto = profile.taxSlabAuto !== false;

  const setIncome = (val) => {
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

  const updateLoan = (id, key, value) => {
    setProfile((prev) => ({
      ...prev,
      loans: prev.loans.map((l) => (l.id === id ? { ...l, [key]: value } : l)),
    }));
  };

  const addLoan = (preset) => {
    setProfile((prev) => ({
      ...prev,
      loans: [
        ...prev.loans,
        {
          id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          type: preset.type,
          lender: preset.lender,
          rateType: 'Floating',
          sanctionYear: 2026,
          occupancy: 'self-occupied',
          principal: preset.principal,
          annualRatePercent: preset.annualRatePercent,
          remainingTenureYears: preset.remainingTenureYears,
          currentEmi: Math.round(
            computeEMI(
              preset.principal,
              preset.annualRatePercent,
              preset.remainingTenureYears * 12
            )
          ),
        },
      ],
    }));
  };

  const removeLoan = (id) => {
    setProfile((prev) => ({
      ...prev,
      loans: prev.loans.filter((l) => l.id !== id),
    }));
  };

  const handleCSVFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const res = parseBankStatementCSV(String(e.target?.result || ''));
      if (!res.ok) {
        setCsvStatus({ ok: false, error: res.error });
        return;
      }
      setCsvStatus(res);
      setProfile((prev) => {
        const nextIncome = res.monthlyIncome > 0 ? res.monthlyIncome : prev.takeHomeIncome;
        return {
          ...prev,
          takeHomeIncome: nextIncome,
          recurring: res.recurring,
          householdBills: res.monthlyHousehold > 0 ? res.monthlyHousehold : prev.householdBills,
          diningSubscriptions: res.monthlyDining > 0 ? res.monthlyDining : prev.diningSubscriptions,
          taxSlab:
            prev.taxSlabAuto !== false
              ? estimateTaxSlab(nextIncome, prev.taxRegime).rate
              : prev.taxSlab,
          creditCard: {
            ...prev.creditCard,
            monthlySpend:
              res.monthlyCardSpend > 0 ? res.monthlyCardSpend : prev.creditCard.monthlySpend,
          },
        };
      });
    };
    reader.readAsText(file);
  };

  const downloadSampleCSV = () => {
    const blob = new Blob([SAMPLE_BANK_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'financeguru-sample-bank-statement.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Income & Spending */}
      <div className="rg-glass p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">Income, Spending & Tax</h2>
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-300 hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Reset all
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label className="text-xs font-semibold text-zinc-400">
              Monthly take-home income
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={profile.takeHomeIncome === 0 ? '' : profile.takeHomeIncome}
              placeholder="35000"
              onChange={(e) => setIncome(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-base font-semibold text-white tabular-nums focus:border-emerald-400 focus:outline-none"
            />
            <Presets values={QUICK_INCOME} current={profile.takeHomeIncome} onPick={setIncome} />
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-400">
              Household bills & groceries
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={profile.householdBills}
              onChange={(e) =>
                setProfile((prev) => ({
                  ...prev,
                  householdBills: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-base font-semibold text-white tabular-nums focus:border-emerald-400 focus:outline-none"
            />
            <Presets
              values={QUICK_BILLS}
              current={profile.householdBills}
              onPick={(v) => setProfile((prev) => ({ ...prev, householdBills: v }))}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-zinc-400">
              Dining, travel & OTT
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={profile.diningSubscriptions}
              onChange={(e) =>
                setProfile((prev) => ({
                  ...prev,
                  diningSubscriptions: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-base font-semibold text-white tabular-nums focus:border-emerald-400 focus:outline-none"
            />
            <Presets
              values={QUICK_LIFESTYLE}
              current={profile.diningSubscriptions}
              onPick={(v) => setProfile((prev) => ({ ...prev, diningSubscriptions: v }))}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-400">Tax Slab</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                  isAuto ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/10 text-zinc-300'
                }`}
              >
                {isAuto ? 'Auto-estimated' : 'Manual'}
              </span>
              {!isAuto && (
                <button
                  type="button"
                  onClick={() =>
                    setProfile((prev) => ({
                      ...prev,
                      taxSlab: autoEst.rate,
                      taxSlabAuto: true,
                    }))
                  }
                  className="text-[10px] font-semibold text-emerald-400 hover:underline cursor-pointer"
                >
                  Use auto
                </button>
              )}
            </div>
            <select
              value={profile.taxSlab}
              onChange={(e) =>
                setProfile((prev) => ({
                  ...prev,
                  taxSlab: Number(e.target.value),
                  taxSlabAuto: false,
                }))
              }
              className="w-full rounded-xl border border-white/15 bg-black px-3 py-2 font-mono text-sm font-semibold text-white"
            >
              {MANUAL_SLAB_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} marginal slab
                </option>
              ))}
            </select>
            <p className="mt-1 text-[10px] text-zinc-500">{autoEst.note}</p>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-zinc-400">
              Tax Regime
            </span>
            <div className="grid grid-cols-2 gap-2">
              {['new', 'old'].map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegime(reg)}
                  className={`rounded-xl border py-2 text-xs font-semibold capitalize transition cursor-pointer ${
                    profile.taxRegime === reg
                      ? 'border-white bg-white text-black'
                      : 'border-white/12 bg-black text-zinc-300 hover:border-white/25'
                  }`}
                >
                  {reg} Regime
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <Upload className="h-3 w-3 text-emerald-400" />
                Upload Bank CSV
              </button>
              <button
                type="button"
                onClick={downloadSampleCSV}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                <Download className="h-3 w-3" />
                Sample CSV
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleCSVFile(e.target.files?.[0])}
              />
            </div>
            {csvStatus && (
              <p
                className={`mt-1.5 text-[11px] font-medium ${
                  csvStatus.ok ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {csvStatus.ok
                  ? `Imported ${csvStatus.rowCount} rows (${formatINR(csvStatus.monthlyIncome)}/mo).`
                  : csvStatus.error}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Loans */}
      <div className="rg-glass p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">
            Active Loans ({profile.loans.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {LOAN_PRESETS.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.type}
                  type="button"
                  onClick={() => addLoan(p)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-black px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:border-emerald-400 cursor-pointer"
                >
                  <Plus className="h-3 w-3 text-emerald-400" />
                  <Icon className="h-3 w-3" />
                  {p.type}
                </button>
              );
            })}
          </div>
        </div>

        {profile.loans.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/12 py-5 text-center text-xs text-zinc-500">
            No active loans. Add one above if applicable.
          </p>
        ) : (
          <div className="space-y-3">
            {profile.loans.map((loan) => {
              const emi = Math.round(
                computeEMI(
                  loan.principal,
                  loan.annualRatePercent,
                  Math.round(loan.remainingTenureYears * 12)
                )
              );
              return (
                <div
                  key={loan.id}
                  className="rounded-xl border border-white/10 bg-black/70 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">
                      {loan.type} Loan{' '}
                      <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300 tabular-nums">
                        EMI {formatINR(emi)}/mo
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLoan(loan.id)}
                      className="rounded p-1 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <input
                      type="text"
                      value={loan.lender}
                      onChange={(e) => updateLoan(loan.id, 'lender', e.target.value)}
                      placeholder="Lender"
                      className="rounded-lg border border-white/15 bg-[#0e0e11] px-3 py-2 text-xs text-white sm:col-span-2"
                    />
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={loan.principal}
                      onChange={(e) =>
                        updateLoan(loan.id, 'principal', Math.max(0, Number(e.target.value) || 0))
                      }
                      aria-label="Principal"
                      className="rounded-lg border border-white/15 bg-[#0e0e11] px-3 py-2 font-mono text-xs text-white tabular-nums"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={loan.annualRatePercent}
                        onChange={(e) =>
                          updateLoan(loan.id, 'annualRatePercent', Math.max(0, Number(e.target.value) || 0))
                        }
                        aria-label="Interest rate"
                        className="rounded-lg border border-white/15 bg-[#0e0e11] px-2 py-2 font-mono text-xs text-white tabular-nums"
                      />
                      <input
                        type="number"
                        min={0.5}
                        step={0.5}
                        value={Number(loan.remainingTenureYears.toFixed(2))}
                        onChange={(e) =>
                          updateLoan(loan.id, 'remainingTenureYears', Math.max(0, Number(e.target.value) || 0))
                        }
                        aria-label="Years remaining"
                        className="rounded-lg border border-white/15 bg-[#0e0e11] px-2 py-2 font-mono text-xs text-white tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Credit Card, Savings & Insurance */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rg-glass p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Credit Card & Assets</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] text-zinc-400">Unpaid card balance</span>
              <input
                type="number"
                min={0}
                step={5000}
                value={profile.creditCard.revolvingBalance}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    creditCard: {
                      ...prev.creditCard,
                      revolvingBalance: Math.max(0, Number(e.target.value) || 0),
                    },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-xs text-white tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-zinc-400">Monthly card spend</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={profile.creditCard.monthlySpend}
                onChange={(e) =>
                  setProfile((prev) => ({
                    ...prev,
                    creditCard: {
                      ...prev.creditCard,
                      monthlySpend: Math.max(0, Number(e.target.value) || 0),
                    },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-xs text-white tabular-nums"
              />
            </label>
          </div>
          <div>
            <span className="text-[11px] text-zinc-400">Fixed Deposit (FD)</span>
            <input
              type="number"
              min={0}
              step={25000}
              value={profile.assets.fdAmount}
              onChange={(e) =>
                setProfile((prev) => ({
                  ...prev,
                  assets: { ...prev.assets, fdAmount: Math.max(0, Number(e.target.value) || 0) },
                }))
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-xs text-white tabular-nums"
            />
            <Presets
              values={QUICK_ASSET}
              current={profile.assets.fdAmount}
              onPick={(v) =>
                setProfile((prev) => ({ ...prev, assets: { ...prev.assets, fdAmount: v } }))
              }
            />
          </div>
          <div>
            <span className="text-[11px] text-zinc-400">Savings account cash</span>
            <input
              type="number"
              min={0}
              step={10000}
              value={profile.assets.savingsCash}
              onChange={(e) =>
                setProfile((prev) => ({
                  ...prev,
                  assets: { ...prev.assets, savingsCash: Math.max(0, Number(e.target.value) || 0) },
                }))
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-xs text-white tabular-nums"
            />
          </div>
        </div>

        <div className="rg-glass p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Insurance Policies</h3>
          {profile.insurancePolicies.map((pol) => {
            const Icon = pol.type === 'Health' ? HeartPulse : ShieldCheck;
            return (
              <div
                key={pol.id}
                className="rounded-xl border border-white/10 bg-black/60 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Icon className="h-4 w-4 text-emerald-400" />
                    {pol.type} Insurance
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile((prev) => ({
                        ...prev,
                        insurancePolicies: prev.insurancePolicies.map((p) =>
                          p.id === pol.id ? { ...p, active: !p.active } : p
                        ),
                      }))
                    }
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold cursor-pointer ${
                      pol.active ? 'bg-emerald-500 text-black' : 'bg-white/10 text-zinc-400'
                    }`}
                  >
                    {pol.active ? 'ON' : 'OFF'}
                  </button>
                </div>
                {pol.active && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={pol.insurer}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          insurancePolicies: prev.insurancePolicies.map((p) =>
                            p.id === pol.id ? { ...p, insurer: e.target.value } : p
                          ),
                        }))
                      }
                      placeholder="Insurer"
                      className="rounded-lg border border-white/15 bg-[#0e0e11] px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={pol.annualPremium}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          insurancePolicies: prev.insurancePolicies.map((p) =>
                            p.id === pol.id
                              ? { ...p, annualPremium: Math.max(0, Number(e.target.value) || 0) }
                              : p
                          ),
                        }))
                      }
                      placeholder="Annual ₹"
                      className="rounded-lg border border-white/15 bg-[#0e0e11] px-2.5 py-1.5 font-mono text-xs text-white tabular-nums"
                    />
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
            <span className="font-mono text-xs text-zinc-400">
              Left:{' '}
              <strong
                className={
                  totals.monthlyLeft < 0
                    ? 'text-rose-400'
                    : totals.surplusStatus === 'warning'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }
              >
                {formatINR(totals.monthlyLeft)}/mo
              </strong>
            </span>
            <button
              type="button"
              onClick={onDone}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-black hover:bg-emerald-400 cursor-pointer"
            >
              <span>View my report</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
