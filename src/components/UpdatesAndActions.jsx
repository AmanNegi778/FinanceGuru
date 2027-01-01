import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  BellOff,
  Volume2,
  Square,
  Copy,
  Check,
  Download,
  Mail,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  evaluateRegulatoryUpdates,
  buildAudioBriefingScript,
  generateBankEmail,
  formatINR,
} from '../utils/financeEngine';

export default function UpdatesAndActions({
  profile,
  snapshot,
  rescue,
  lenderProfiles,
  selectedLoanId,
  extraMonthly,
}) {
  const [showMuted, setShowMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [emailTemplate, setEmailTemplate] = useState('tenure-reduction');
  const [emailLoanId, setEmailLoanId] = useState(selectedLoanId || '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSpeechSupported(
      typeof window !== 'undefined' && 'speechSynthesis' in window
    );
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (selectedLoanId && !emailLoanId) {
      setEmailLoanId(selectedLoanId);
    }
  }, [selectedLoanId, emailLoanId]);

  const evaluatedUpdates = useMemo(
    () => evaluateRegulatoryUpdates(profile, lenderProfiles),
    [profile, lenderProfiles]
  );
  const matchedUpdates = evaluatedUpdates.filter((u) => u.matched);
  const mutedUpdates = evaluatedUpdates.filter((u) => !u.matched);

  const audioScript = useMemo(
    () => buildAudioBriefingScript({ lang: 'en', profile, snapshot, rescue }),
    [profile, snapshot, rescue]
  );

  const activeLoan =
    profile.loans.find((l) => l.id === emailLoanId) || profile.loans[0] || null;
  const activeLoanIdx = activeLoan
    ? profile.loans.findIndex((l) => l.id === activeLoan.id)
    : -1;
  const activeLenderProfile =
    activeLoanIdx >= 0 ? lenderProfiles[activeLoanIdx] : null;

  const emailContent = useMemo(
    () =>
      generateBankEmail({
        templateId: emailTemplate,
        loan: activeLoan,
        lenderProfile: activeLenderProfile,
        extraMonthly:
          extraMonthly > 0
            ? extraMonthly
            : Math.max(0, Math.round(snapshot.monthlySurplus)),
        kfsMismatchAmount: 18000,
        bundledInsuranceAmount: 45000,
        targetRate: activeLoan
          ? Math.max(6.5, Number(activeLoan.annualRatePercent) - 0.45)
          : 8.15,
      }),
    [emailTemplate, activeLoan, activeLenderProfile, extraMonthly, snapshot.monthlySurplus]
  );

  const toggleSpeak = () => {
    if (!speechSupported) return;
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(audioScript);
    utter.lang = 'en-IN';
    utter.rate = 0.96;

    const voices = synth.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferred) utter.voice = preferred;

    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utter);
  };

  const handleCopyEmail = async () => {
    const fullText = `Subject: ${emailContent.subject}\n\n${emailContent.body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = fullText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleDownloadSummary = () => {
    const lines = [
      'FinanceGuru: PRIVATE FAMILY FINANCIAL SUMMARY',
      '============================================',
      `Household: ${profile.householdName}`,
      `Monthly Take Home: ${formatINR(snapshot.takeHomeIncome)}`,
      `Total Bills & EMIs: ${formatINR(snapshot.totalOutflow)}`,
      `Monthly Surplus: ${formatINR(snapshot.monthlySurplus)} (${snapshot.surplusPercent.toFixed(1)}%)`,
      `Tax Regime: ${profile.taxRegime.toUpperCase()} (${(rescue.effectiveTaxRate * 100).toFixed(1)}% marginal incl. cess)`,
      '',
      'TOP ACTION BRIEFING:',
      audioScript,
      '',
      'MATCHED REGULATORY ALERTS:',
      ...matchedUpdates.map((u) => `${u.circularRef} ${u.titleEn}: ${u.reasonEn}`),
      '',
      'READY BANK EMAIL:',
      `Subject: ${emailContent.subject}`,
      '',
      emailContent.body,
      '',
      'Disclaimer: Educational arithmetic & public rule literacy tool only. Not SEBI registered investment advice.',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'financeguru-action-pack.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="step-updates"
      className="bg-transparent py-8 sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              <span>Step 7</span>
              <span className="h-1 w-1 rounded-full bg-emerald-400" />
              <span>Personalized Alerts & Action Pack</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Updates That Actually Affect Me
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Noise free RBI and tax rule matching. Edit your loans or flip Old vs. New Tax Regime in Step 1 and watch alerts filter instantly.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
              {matchedUpdates.length} Matched
            </span>
            <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-600">
              {mutedUpdates.length} Muted
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {matchedUpdates.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              No regulatory alerts currently match your profile. Add a loan or switch to New Tax Regime to see targeted rules.
            </div>
          ) : (
            matchedUpdates.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs transition hover:border-emerald-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      <BellRing className="h-3 w-3" />
                      Active Match
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                      {item.circularRef}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      Eff. {item.effectiveDate}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {item.category}
                  </span>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900">
                  {item.titleEn}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {item.summaryEn}
                </p>
                <p className="mt-2 text-xs font-semibold text-emerald-800">
                  Why it is shown: {item.reasonEn}
                </p>
              </div>
            ))
          )}
        </div>

        {mutedUpdates.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowMuted((s) => !s)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-200 cursor-pointer"
            >
              <BellOff className="h-3.5 w-3.5" />
              <span>
                {showMuted ? 'Hide' : 'Show'} {mutedUpdates.length} Muted / Irrelevant Update
                {mutedUpdates.length === 1 ? '' : 's'}
              </span>
              {showMuted ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showMuted && (
              <div className="mt-3 space-y-2.5">
                {mutedUpdates.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-dashed border-slate-300 bg-slate-100/70 p-4 opacity-75"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500">
                      <span className="rounded bg-slate-200 px-2 py-0.5 font-mono">
                        {item.circularRef}
                      </span>
                      <span>MUTED · {item.category}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-600">
                      {item.titleEn}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.reasonEn}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Plain English Audio Briefing Card */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 sm:p-6">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Plain Language Summary
            </span>

            <h3 className="mt-2 text-lg font-extrabold text-slate-900">
              Your 30 Second Action Briefing
            </h3>

            <p className="mt-3 flex-1 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
              {audioScript}
            </p>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={toggleSpeak}
                disabled={!speechSupported}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-50 ${
                  speaking
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {speaking ? (
                  <>
                    <Square className="h-4 w-4 fill-current" />
                    Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" />
                    Listen (Audio)
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadSummary}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Download .txt
              </button>
            </div>
            {!speechSupported && (
              <p className="mt-2 text-[11px] text-amber-700">
                Browser speech synthesis is unavailable in this environment. You can still read or download the summary.
              </p>
            )}
          </div>

          {/* 1 Click Ready to Copy Bank Email Generator */}
          <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Mail className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Ready Bank Email Generator
                </h3>
                <p className="text-xs text-slate-500">
                  Auto filled with your lender, loan figures & RBI circular citations
                </p>
              </div>
            </div>

            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Template
                </span>
                <select
                  value={emailTemplate}
                  onChange={(e) => setEmailTemplate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                >
                  <option value="tenure-reduction">
                    1. Apply extra payment toward Tenure Reduction (not EMI)
                  </option>
                  <option value="kfs-dispute">
                    2. Dispute undisclosed KFS fee / illegal prepayment clause
                  </option>
                  <option value="spread-revision">
                    3. Request floating rate spread revision / interest match
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Target Loan Account
                </span>
                <select
                  value={activeLoan?.id || ''}
                  onChange={(e) => setEmailLoanId(e.target.value)}
                  disabled={profile.loans.length === 0}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none disabled:opacity-60"
                >
                  {profile.loans.length === 0 ? (
                    <option value="">No active loan added</option>
                  ) : (
                    profile.loans.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.type} Loan ({l.lender})
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>

            <div className="mb-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800">
              <span className="text-slate-500">Subject:</span> {emailContent.subject}
            </div>

            <textarea
              readOnly
              value={emailContent.body}
              rows={11}
              className="w-full flex-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 font-mono text-[11px] leading-relaxed text-slate-800 focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                Always send from your registered email ID and keep the acknowledgement ticket.
              </span>
              <button
                type="button"
                onClick={handleCopyEmail}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition cursor-pointer ${
                  copied ? 'bg-emerald-600' : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied to Clipboard
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Email
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
