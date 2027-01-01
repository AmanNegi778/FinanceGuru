import React, { useState } from 'react';
import {
  Building2,
  ExternalLink,
  Phone,
  Clock,
  ShieldCheck,
  Search,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { profileLender } from '../utils/financeEngine';

const ENTITY_BADGE_STYLES = {
  'Public Sector Bank': 'bg-slate-900 text-white',
  'Private Bank': 'bg-indigo-100 text-indigo-900',
  NBFC: 'bg-amber-100 text-amber-900',
  'Housing Finance Company (HFC)': 'bg-purple-100 text-purple-900',
  'Scheduled Bank (Inferred)': 'bg-slate-200 text-slate-800',
};

export default function LenderWatchdog({ loans, lenderProfiles, onAddDemoHfc }) {
  const [quickQuery, setQuickQuery] = useState('');
  const quickMatch = quickQuery.trim() ? profileLender(quickQuery) : null;

  const hasHfc = lenderProfiles.some((lp) => lp.isHFC);

  return (
    <section
      id="step-lender"
      className="bg-transparent py-8 sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-800">
              <span>Step 4</span>
              <span className="h-1 w-1 rounded-full bg-emerald-600" />
              <span>Smart Escalation Router</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Who Handles My Loan?
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Wrong portal means a rejected complaint. FinanceGuru classifies each lender (Bank vs. NBFC vs. HFC) and routes escalations to RB-IOS, 2026 or NHB GRIDS automatically.
            </p>
          </div>

          {!hasHfc && onAddDemoHfc && (
            <button
              type="button"
              onClick={onAddDemoHfc}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-semibold text-purple-900 transition hover:bg-purple-100 md:self-auto cursor-pointer"
            >
              <Building2 className="h-3.5 w-3.5" />
              Try Demo HFC (See NHB GRIDS Routing)
            </button>
          )}
        </div>

        {/* Lender Profile Cards */}
        {loans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
            Add a loan in Step 1 to profile its bank / NBFC / HFC and get its exact complaint escalation portal.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {lenderProfiles.map((lp, i) => {
              const loan = loans[i];
              const badgeCls =
                ENTITY_BADGE_STYLES[lp.entityType] || 'bg-slate-200 text-slate-800';
              return (
                <div
                  key={loan?.id || `${lp.matchedName}-${i}`}
                  className={`flex flex-col rounded-2xl border p-5 shadow-xs sm:p-6 ${
                    lp.isHFC
                      ? 'border-purple-200 bg-purple-50/20'
                      : 'border-slate-200 bg-slate-50/40'
                  }`}
                >
                  {/* Card Top */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {loan ? `${loan.type} Loan Lender` : 'Lender Profile'}
                      </span>
                      <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                        {lp.matchedName}
                      </h3>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${badgeCls}`}>
                      {lp.entityType}
                    </span>
                  </div>

                  {/* Seeded Regulatory Snapshot Box */}
                  <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 border border-amber-200">
                        <AlertCircle className="h-3 w-3" />
                        Demo / Seeded Regulatory Snapshot
                      </span>
                      <span className="text-[10px] font-medium text-slate-400">
                        {lp.demoSnapshot.snapshotPeriod}
                      </span>
                    </div>
                    <dl className="space-y-1.5 text-xs">
                      <div className="flex flex-col sm:flex-row sm:gap-2">
                        <dt className="w-36 shrink-0 font-semibold text-slate-500">
                          Penalty Category:
                        </dt>
                        <dd className="text-slate-800">{lp.demoSnapshot.penaltyCategory}</dd>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:gap-2">
                        <dt className="w-36 shrink-0 font-semibold text-slate-500">
                          Complaint Trend:
                        </dt>
                        <dd className="text-slate-800">{lp.demoSnapshot.complaintTrend}</dd>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:gap-2">
                        <dt className="w-36 shrink-0 font-semibold text-slate-500">
                          Grievance SLA:
                        </dt>
                        <dd className="text-slate-800">
                          {lp.demoSnapshot.grievanceSla}
                          {lp.demoSnapshot.avgResolutionDays && (
                            <span className="ml-1 font-semibold text-emerald-700">
                              (Demo avg: {lp.demoSnapshot.avgResolutionDays} days)
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Smart Escalation Router Box */}
                  <div
                    className={`mt-4 rounded-xl border p-4 ${
                      lp.isHFC
                        ? 'border-purple-200 bg-purple-50 text-purple-950'
                        : 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider opacity-80">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Routed Escalation Portal ({lp.regulator})
                        </span>
                        <h4 className="mt-1 text-sm font-extrabold">
                          {lp.portal.schemeName}
                        </h4>
                        <p className="mt-1 text-xs opacity-90">{lp.portal.note}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <a
                        href={lp.portal.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-white transition ${
                          lp.isHFC
                            ? 'bg-purple-700 hover:bg-purple-800'
                            : 'bg-emerald-700 hover:bg-emerald-800'
                        }`}
                      >
                        <span>{lp.portal.portalLabel}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-3 py-1.5 text-slate-800 border border-slate-200">
                        <Phone className="h-3 w-3" />
                        {lp.portal.helpline}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Mini Visual 30-day / 90-day Complaint Timeline Tracker */}
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-4.5 w-4.5 text-slate-800" />
            <h3 className="text-sm font-bold text-slate-900">
              30-Day Wait + 90-Day Escalation Timeline Tracker
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {[
              {
                day: 'Day 0',
                title: 'Send Written Email',
                desc: 'Email Principal Nodal Officer (use Step 7 template) and save the ticket number.',
                color: 'bg-slate-900 text-white',
              },
              {
                day: 'Days 1 to 30',
                title: 'Mandatory Lender Wait',
                desc: 'Give the Bank / NBFC / HFC 30 days to reply or fix the KFS / penalty issue.',
                color: 'bg-amber-500 text-white',
              },
              {
                day: 'Day 31',
                title: 'Escalation Unlocks',
                desc: 'If unresolved or rejected, file free on cms.rbi.org.in (Banks/NBFCs) or NHB GRIDS (HFCs).',
                color: 'bg-emerald-700 text-white',
              },
              {
                day: 'Within 90 Days',
                title: 'Filing Deadline',
                desc: 'Submit before 90 days (+ up to 1-yr cap nuances) with KFS + Agreement PDFs attached.',
                color: 'bg-rose-600 text-white',
              },
            ].map((stage, idx) => (
              <div key={stage.day} className="relative rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${stage.color}`}>
                    {stage.day}
                  </span>
                  {idx < 3 && (
                    <ArrowRight className="hidden h-3.5 w-3.5 text-slate-300 md:block" />
                  )}
                </div>
                <p className="text-xs font-bold text-slate-900">{stage.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{stage.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Instant Lender Lookup Sandbox */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 shrink-0">
              <Search className="h-4 w-4 text-emerald-700" />
              <span>Quick Portal Check:</span>
            </div>
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Type any Indian lender (e.g., LIC Housing Finance, Bajaj Finserv, SBI, HDFC Bank…)"
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          {quickMatch && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs border border-slate-200">
              <div>
                <strong className="text-slate-900">{quickMatch.matchedName}</strong>{' '}
                <span className="text-slate-500">→ {quickMatch.entityType}</span>
              </div>
              <div className="font-semibold text-emerald-800">
                Portal:{' '}
                <span className={quickMatch.isHFC ? 'text-purple-800' : 'text-emerald-800'}>
                  {quickMatch.portal.schemeName} ({quickMatch.portal.portalLabel})
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
