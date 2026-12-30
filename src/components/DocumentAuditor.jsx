import React, { useMemo, useState } from 'react';
import {
  FileSearch,
  AlertOctagon,
  ShieldCheck,
  Upload,
  HeartPulse,
  FileText,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { SAMPLE_DOCUMENTS } from '../data/mockData';
import {
  auditLoanPair,
  auditHealthPolicy,
  formatINR,
  simulateTenureCreep,
  formatMonthsToYears,
} from '../utils/financeEngine';

/**
 * Lightweight offline-safe text extractor for .txt and simple uncompressed .pdf files.
 * Never throws or blocks on scanned/compressed PDFs; prompts user to paste text if needed.
 */
async function extractFileText(file) {
  const lower = (file?.name || '').toLowerCase();
  if (lower.endsWith('.txt') || file.type === 'text/plain') {
    return { text: await file.text(), note: `Loaded plain text from ${file.name}` };
  }

  // Best-effort offline PDF literal-string extractor
  const buffer = await file.arrayBuffer();
  const raw = new TextDecoder('latin1').decode(buffer);
  const chunks = [];
  const parenRegex = /\(([^()\\]{4,})\)/g;
  let m;
  while ((m = parenRegex.exec(raw)) !== null) {
    const cleaned = m[1].replace(/[^\x20-\x7E]/g, ' ').trim();
    if (cleaned.length >= 4 && /[A-Za-z0-9]/.test(cleaned)) {
      chunks.push(cleaned);
    }
  }
  const joined = chunks.join(' ').replace(/\s+/g, ' ').trim();
  if (joined.length > 60) {
    return {
      text: joined,
      note: `Extracted readable text from ${file.name} locally (review below. Compressed or scanned PDFs may need copy paste).`,
    };
  }
  return {
    text: '',
    note: `${file.name} appears scanned or Flate-compressed. Paste the key lines manually below or use our 1-click Sample Trapped Loan Pair!`,
  };
}

export default function DocumentAuditor({ loans }) {
  const [mode, setMode] = useState('loan'); // 'loan' | 'health'
  const [kfsText, setKfsText] = useState(SAMPLE_DOCUMENTS.loanPair.kfsText);
  const [agreementText, setAgreementText] = useState(SAMPLE_DOCUMENTS.loanPair.agreementText);
  const [policyText, setPolicyText] = useState(SAMPLE_DOCUMENTS.healthPolicy.policyText);
  const [uploadNote, setUploadNote] = useState('');

  const primaryLoan = loans[0] || {
    type: 'Home',
    rateType: 'Floating',
    sanctionYear: 2026,
    principal: 5000000,
    annualRatePercent: 8.6,
    remainingTenureYears: 20,
  };

  const [auditRateType, setAuditRateType] = useState(primaryLoan.rateType || 'Floating');
  const [auditSanctionYear, setAuditSanctionYear] = useState(primaryLoan.sanctionYear || 2026);

  const loanAudit = useMemo(
    () =>
      auditLoanPair(kfsText, agreementText, {
        rateType: auditRateType,
        sanctionYear: auditSanctionYear,
        principal: primaryLoan.principal,
      }),
    [kfsText, agreementText, auditRateType, auditSanctionYear, primaryLoan.principal]
  );

  const healthAudit = useMemo(() => auditHealthPolicy(policyText), [policyText]);

  const creepExample = useMemo(
    () =>
      simulateTenureCreep(
        primaryLoan.principal,
        primaryLoan.annualRatePercent,
        primaryLoan.remainingTenureYears,
        1.0
      ),
    [primaryLoan.principal, primaryLoan.annualRatePercent, primaryLoan.remainingTenureYears]
  );

  const loadSampleLoan = () => {
    setMode('loan');
    setKfsText(SAMPLE_DOCUMENTS.loanPair.kfsText);
    setAgreementText(SAMPLE_DOCUMENTS.loanPair.agreementText);
    setAuditRateType('Floating');
    setAuditSanctionYear(2026);
    setUploadNote('Loaded sample trapped KFS vs. Sanction Letter pair (3 deliberate traps + tenure creep clause).');
  };

  const loadSampleHealth = () => {
    setMode('health');
    setPolicyText(SAMPLE_DOCUMENTS.healthPolicy.policyText);
    setUploadNote('Loaded sample SurakshaCare health policy snippet (48-mo PED + room-rent cap).');
  };

  const handleUpload = async (file, target) => {
    if (!file) return;
    try {
      const { text, note } = await extractFileText(file);
      setUploadNote(note);
      if (text) {
        if (target === 'kfs') setKfsText(text);
        else if (target === 'agreement') setAgreementText(text);
        else setPolicyText(text);
      }
    } catch {
      setUploadNote('Could not read file locally. Please try a .txt file or paste text directly.');
    }
  };

  return (
    <section
      id="step-audit"
      className="bg-transparent py-8 sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading + Mode Toggle */}
        <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              <span>Step 5</span>
              <span className="h-1 w-1 rounded-full bg-rose-400" />
              <span>KFS vs. Agreement Diff</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Fine-Print Trap Auditor
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Compare a short Key Facts Statement (KFS) side by side against the full Sanction Letter, or audit a Health Insurance policy against IRDAI limits locally.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadSampleLoan}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                mode === 'loan'
                  ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FileSearch className="h-3.5 w-3.5" />
              Load Sample Trapped Loan Pair
            </button>
            <button
              type="button"
              onClick={loadSampleHealth}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                mode === 'health'
                  ? 'border-blue-700 bg-blue-700 text-white shadow-xs'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <HeartPulse className="h-3.5 w-3.5" />
              Load Sample Health Insurance Policy
            </button>
          </div>
        </div>

        {uploadNote && (
          <div className="mb-5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700 shadow-xs">
            <strong className="text-slate-900">Document Note:</strong> {uploadNote}
          </div>
        )}

        {mode === 'loan' ? (
          <>
            {/* Loan Rule Parameters Bar */}
            <div className="mb-5 flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span>Check Against Rate Type:</span>
                <select
                  value={auditRateType}
                  onChange={(e) => setAuditRateType(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                >
                  <option value="Floating">Floating</option>
                  <option value="Hybrid">Hybrid (Floating Phase)</option>
                  <option value="Fixed">Fixed</option>
                </select>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span>Sanction Year:</span>
                <select
                  value={auditSanctionYear}
                  onChange={(e) => setAuditSanctionYear(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                >
                  <option value={2026}>2026 or later (RBI/2025-26/64 active)</option>
                  <option value={2024}>2024 (Pre-2026)</option>
                  <option value={2022}>Before 2024</option>
                </select>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    loanAudit.traps.length > 0
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {loanAudit.traps.length} Trap{loanAudit.traps.length === 1 ? '' : 's'} Flagged
                </span>
                {loanAudit.totalDirectRupeeRisk > 0 && (
                  <span className="rounded-full bg-slate-900 px-3 py-1 font-mono text-xs font-bold text-white tabular-nums">
                    Exposure: {formatINR(loanAudit.totalDirectRupeeRisk)}
                  </span>
                )}
              </div>
            </div>

            {/* Side-by-Side Document Diff Editors */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Left: KFS */}
              <div className="flex flex-col rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-emerald-700" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Short Bank Summary (KFS)
                    </h3>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3 w-3" />
                    .txt / .pdf
                    <input
                      type="file"
                      accept=".txt,.pdf,text/plain,application/pdf"
                      className="hidden"
                      onChange={(e) => handleUpload(e.target.files?.[0], 'kfs')}
                    />
                  </label>
                </div>
                <textarea
                  value={kfsText}
                  onChange={(e) => setKfsText(e.target.value)}
                  rows={12}
                  spellCheck={false}
                  className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              {/* Right: Sanction Letter / Agreement */}
              <div className="flex flex-col rounded-2xl border border-rose-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertOctagon className="h-4 w-4 text-rose-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Full Sanction Letter / Loan Agreement
                    </h3>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                    <Upload className="h-3 w-3" />
                    .txt / .pdf
                    <input
                      type="file"
                      accept=".txt,.pdf,text/plain,application/pdf"
                      className="hidden"
                      onChange={(e) => handleUpload(e.target.files?.[0], 'agreement')}
                    />
                  </label>
                </div>
                <textarea
                  value={agreementText}
                  onChange={(e) => setAgreementText(e.target.value)}
                  rows={12}
                  spellCheck={false}
                  className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-rose-50/20 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-rose-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Deterministic Trap Flags */}
            <div className="mt-6 space-y-4">
              {loanAudit.traps.length === 0 ? (
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700" />
                  <span>
                    No fee mismatch, forced bundled insurance, or prepayment penalty trap detected between these two texts.
                  </span>
                </div>
              ) : (
                loanAudit.traps.map((trap) => (
                  <div
                    key={trap.id}
                    className={`rounded-2xl border p-5 shadow-xs ${
                      trap.severity === 'high'
                        ? 'border-rose-300 bg-white'
                        : 'border-amber-300 bg-amber-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            trap.severity === 'high'
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-500 text-white'
                          }`}
                        >
                          <AlertOctagon className="h-3 w-3" />
                          {trap.ruleRef}
                        </span>
                        <h4 className="mt-2 text-base font-extrabold text-slate-900">
                          {trap.titleEn}
                        </h4>
                      </div>
                      {trap.amountImpact > 0 && (
                        <span className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-1 font-mono text-sm font-extrabold text-rose-700 tabular-nums">
                          {formatINR(trap.amountImpact)}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                      {trap.summaryEn}
                    </p>

                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
                        <span className="mb-1 block font-bold text-emerald-900">
                          What KFS Said:
                        </span>
                        <p className="font-mono text-[11px] text-emerald-950">
                          “{trap.kfsQuote}”
                        </p>
                      </div>
                      <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs">
                        <span className="mb-1 block font-bold text-rose-900">
                          Hidden Clause in Agreement:
                        </span>
                        <p className="font-mono text-[11px] text-rose-950">
                          “{trap.agreementQuote}”
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* Silent Tenure Creep Numerical Example */}
              {primaryLoan.principal > 0 && creepExample.extraMonths > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Clock className="h-4.5 w-4.5 text-amber-600" />
                    <h4 className="text-sm font-bold text-slate-900">
                      Silent Tenure Creep Illustration (+1.0% Rate Hike on Your {primaryLoan.type} Loan)
                    </h4>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    If your lender holds EMI fixed at{' '}
                    <strong className="tabular-nums">{formatINR(creepExample.fixedEmi)}/mo</strong>{' '}
                    when rates jump from{' '}
                    <strong>{Number(primaryLoan.annualRatePercent).toFixed(2)}%</strong> to{' '}
                    <strong>{(Number(primaryLoan.annualRatePercent) + 1).toFixed(2)}%</strong>:{' '}
                    {creepExample.negativeAmortization ? (
                      <strong className="text-rose-700">
                        WARNING: your EMI would not even cover Month 1 interest ({formatINR(creepExample.firstMonthInterest)}). Balance would grow instead of shrinking.
                      </strong>
                    ) : (
                      <>
                        your loan silently stretches by{' '}
                        <strong className="text-rose-700">
                          +{formatMonthsToYears(creepExample.extraMonths)}
                        </strong>{' '}
                        and costs{' '}
                        <strong className="text-rose-700 tabular-nums">
                          +{formatINR(creepExample.extraInterest)}
                        </strong>{' '}
                        in extra interest!
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          /* HEALTH INSURANCE POLICY AUDITOR */
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex flex-col rounded-2xl border border-blue-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HeartPulse className="h-4.5 w-4.5 text-blue-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Health Insurance Policy Text
                  </h3>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3 w-3" />
                  .txt / .pdf
                  <input
                    type="file"
                    accept=".txt,.pdf,text/plain,application/pdf"
                    className="hidden"
                    onChange={(e) => handleUpload(e.target.files?.[0], 'policy')}
                  />
                </label>
              </div>
              <textarea
                value={policyText}
                onChange={(e) => setPolicyText(e.target.value)}
                rows={14}
                spellCheck={false}
                className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-4">
              {/* IRDAI Key Rights Strip */}
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Max PED Wait', value: '36 Months' },
                  { label: 'Free-Look Window', value: '30 Days' },
                  { label: 'Cashless Pre-Auth / Exit', value: '1 Hr / 3 Hrs' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-center"
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-blue-800">
                      {stat.label}
                    </span>
                    <span className="mt-0.5 block text-sm font-extrabold text-blue-950">
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>

              {healthAudit.flags.map((flag) => (
                <div
                  key={flag.id}
                  className={`rounded-2xl border p-4 shadow-xs ${
                    flag.severity === 'high'
                      ? 'border-rose-300 bg-white'
                      : flag.severity === 'medium'
                      ? 'border-amber-300 bg-amber-50/50'
                      : 'border-blue-200 bg-white'
                  }`}
                >
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      flag.severity === 'high'
                        ? 'bg-rose-600 text-white'
                        : flag.severity === 'medium'
                        ? 'bg-amber-500 text-white'
                        : 'bg-blue-700 text-white'
                    }`}
                  >
                    {flag.ruleRef}
                  </span>
                  <h4 className="mt-2 text-sm font-extrabold text-slate-900">
                    {flag.titleEn}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {flag.summaryEn}
                  </p>
                  <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
                    “{flag.quote}”
                  </p>
                </div>
              ))}

              {healthAudit.passed.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{p.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
