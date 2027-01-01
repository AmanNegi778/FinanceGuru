import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  RotateCcw,
  TrendingDown,
  FileSearch,
  BellRing,
  Sparkles,
  Lock,
  PanelRightOpen,
  ArrowRight,
  MessageSquare,
} from 'lucide-react';
import {
  CHAT_STAGES,
  processChatTurn,
} from '../utils/chatFlow';
import {
  computeProfileTotals,
  simulatePrepayment,
  formatINR,
  formatShortINR,
  formatTenureMonths,
} from '../utils/financeMath';
import MonthlyReview from './MonthlyReview';
import ProfileSnapshotCard from './ProfileSnapshotCard';
import ProfileForm from './ProfileForm';

export default function GuidedChatIntake({
  profile,
  setProfile,
  chatMessages,
  setChatMessages,
  chatState,
  setChatState,
  profileCompleted,
  onMarkComplete,
  onTrySampleFamily,
  onClearAll,
  onOpenStep,
  onQuickPrepay,
}) {
  const [inputValue, setInputValue] = useState('');
  const [viewMode, setViewMode] = useState('chat'); // 'chat' | 'form'
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [quickExtra, setQuickExtra] = useState(null);
  const scrollEndRef = useRef(null);
  const inputRef = useRef(null);

  const totals = computeProfileTotals(profile);

  useEffect(() => {
    const log = scrollEndRef.current;
    const last = log?.lastElementChild;
    if (!last) return;
    const question = chatMessages.at(-2)?.text || '';
    const comparison = last.querySelector('details[open]');
    if (comparison && /schemes?|invest|deposit|ppf|nsc|where.*put/i.test(question)) {
      log.scrollTop = comparison.offsetTop - 24;
    } else {
      log.scrollTop = last.offsetTop - 20;
    }
  }, [chatMessages, viewMode]);

  const handleSend = (rawText) => {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return;

    const userMsg = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      role: 'user',
      text: trimmed,
    };

    const result = processChatTurn({
      text: trimmed,
      profile,
      chatState,
      profileCompleted,
    });

    setProfile(result.nextProfile);
    setChatState(result.nextChatState);
    if (result.profileCompleted && !profileCompleted) {
      onMarkComplete();
    }

    setChatMessages(prev => [...prev, userMsg, result.botMessage]);
    setInputValue('');
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSend(inputValue);
  };

  // Prepayment quick preview calculation for first loan
  const primaryLoan = totals.loanSummaries[0] || null;
  const quickPrepayPreview =
    primaryLoan && quickExtra
      ? simulatePrepayment(
          primaryLoan.principal,
          primaryLoan.annualRatePercent,
          primaryLoan.remainingMonths,
          quickExtra,
          totals.monthlyLeft
        )
      : null;

  const activeStageIdx = CHAT_STAGES.findIndex((s) => s.id === chatState.stage);

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Top Summary Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-zinc-300 tabular-nums">
            IN <strong className="text-white">{formatINR(totals.monthlyIncome)}</strong>
          </span>
          <span
            className={`rounded-full border px-3 py-1.5 tabular-nums ${
              totals.surplusStatus === 'negative'
                ? 'border-rose-500/45 bg-rose-500/15 text-rose-300'
                : totals.surplusStatus === 'warning'
                ? 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
            }`}
          >
            LEFT <strong>{formatINR(totals.monthlyLeft)}</strong>/mo
          </span>
          <span className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] text-zinc-400 sm:inline-flex">
            <Lock className="h-2.5 w-2.5 text-emerald-400" />
            Profile stays on this device
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setQuickExtra(null);
            setViewMode('chat');
            onClearAll();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1.5 text-xs font-semibold text-rose-300 transition hover:border-rose-400/60 hover:bg-rose-500/20 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset profile
        </button>
      </div>

      <div className="mb-5 flex items-center gap-4 text-xs text-zinc-300">
        <span>{CHAT_STAGES[activeStageIdx]?.label}</span>
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {CHAT_STAGES.map((stage, i) => (
            <span key={stage.id} className={i <= activeStageIdx ? 'h-1 flex-1 rounded bg-emerald-400' : 'h-1 flex-1 rounded bg-white/15'} />
          ))}
        </div>
        <span>{activeStageIdx + 1} of {CHAT_STAGES.length}</span>
      </div>

      {/* Mode Switch: Chat Split-Screen vs. Edit as Form */}
      {viewMode === 'form' ? (
        <div className="animate-fade-in">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMode('chat')}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10 cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
              Back to Guided Chat
            </button>
          </div>
          <ProfileForm
            profile={profile}
            setProfile={setProfile}
            onDone={() => {
              onMarkComplete();
              setChatState({ stage: 'optimize' });
              setChatMessages(prev => [...prev, { id: 'review-' + Date.now(), role: 'bot', text: 'Here’s the review based on your form.', chips: ['Compare schemes', 'Change goal'], showOptimizeActions: true }]);
              setViewMode('chat');
            }}
            onClearAll={onClearAll}
          />
        </div>
      ) : (
        /* Responsive Split-Screen: 60% Guided Chat + 40% Sticky Live Snapshot */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* LEFT (~60%): Guided Chat Panel */}
          <div className="flex h-[min(680px,72dvh)] min-h-[440px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0e1110] lg:col-span-7">
            {/* Chat Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-semibold tracking-tight text-white">Your money, month by month</h1>
                </div>
                <p className="mt-1 text-xs text-zinc-400">Round numbers are fine. Leave out account numbers and IDs.</p>
              </div>
              <button type="button" onClick={onTrySampleFamily} className="cursor-pointer text-xs font-medium text-emerald-300 hover:underline">
                See an example
              </button>
            </div>

            {/* Messages Area */}
            <div ref={scrollEndRef} role="log" aria-label="Financial conversation" className="relative flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
              {chatMessages.map((msg, idx) => {
                const isBot = msg.role === 'bot';
                const isLatestBot =
                  isBot &&
                  idx ===
                    chatMessages.reduce(
                      (last, m, i) => (m.role === 'bot' ? i : last),
                      -1
                    );

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col break-words [overflow-wrap:anywhere] ${isBot ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[82%] ${
                        isBot
                          ? 'bg-[#1b211f] text-zinc-100'
                          : 'bg-[#b9ead3] font-medium text-[#0a3021]'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {isLatestBot && chatState.stage === 'optimize' && (
                      <MonthlyReview profile={profile} compare={/scheme|invest|deposit|ppf|nsc|where.*put/i.test(chatMessages[idx-1]?.text || '') || ['Five years','Retirement'].includes(profile.goal)} />
                    )}

                    {/* Quick-reply chips (only active on latest bot message for zero clutter) */}
                    {isLatestBot && Array.isArray(msg.chips) && msg.chips.length > 0 && (
                      <div className="mt-2.5 flex max-w-[95%] flex-wrap gap-1.5">
                        {msg.chips.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleSend(chip)}
                            className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:border-emerald-400 hover:bg-emerald-500/15 hover:text-white cursor-pointer"
                          >
                            {chip}
                          </button>
                        ))}
                        {msg.showSampleButton && (
                          <button
                            type="button"
                            onClick={onTrySampleFamily}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-zinc-200 cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3 text-emerald-700" />
                            Try Sample Family
                          </button>
                        )}
                        {msg.showFormShortcut && (
                          <button
                            type="button"
                            onClick={() => setViewMode('form')}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 cursor-pointer"
                          >
                            Edit as form
                          </button>
                        )}
                      </div>
                    )}

                    {/* Optimize & Protect Action Hooks (Stage 3) */}
                    {isLatestBot && msg.showOptimizeActions && (
                      <div className="mt-3 w-full max-w-[95%] space-y-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5">
                        {primaryLoan && (
                          <div>
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-emerald-300">
                                Quick Prepay Check ({primaryLoan.type} Loan)
                              </span>
                              <div className="flex gap-1.5">
                                {[2000, 5000, 10000].map((amt) => (
                                  <button
                                    key={amt}
                                    type="button"
                                    onClick={() => setQuickExtra(amt)}
                                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold transition cursor-pointer ${
                                      quickExtra === amt
                                        ? 'bg-emerald-500 text-black'
                                        : 'border border-white/15 bg-black/60 text-zinc-200 hover:border-emerald-400'
                                    }`}
                                  >
                                    +{formatShortINR(amt)}/mo
                                  </button>
                                ))}
                              </div>
                            </div>
                            {quickPrepayPreview && quickPrepayPreview.ok && (
                              <div className="mb-2 rounded-xl border border-white/10 bg-black/70 px-3 py-2 text-xs text-zinc-200">
                                Paying <strong className="text-white">+{formatINR(quickExtra)}/mo</strong> saves{' '}
                                <strong className="font-mono text-emerald-400">
                                  {formatINR(quickPrepayPreview.interestSaved)}
                                </strong>{' '}
                                and finishes{' '}
                                <strong className="font-mono text-white">
                                  {formatTenureMonths(quickPrepayPreview.monthsSaved)}
                                </strong>{' '}
                                sooner.
                                {quickPrepayPreview.exceedsSurplus && (
                                  <span className="mt-1 block text-[11px] text-amber-300">
                                    Note: +{formatINR(quickExtra)}/mo exceeds your current leftover ({formatINR(Math.max(0, totals.monthlyLeft))}/mo).
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          {primaryLoan && (
                            <button
                              type="button"
                              onClick={() => onQuickPrepay(quickExtra || 5000)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-black transition hover:bg-emerald-400 cursor-pointer"
                            >
                              <TrendingDown className="h-3.5 w-3.5" />
                              See Prepayment Savings
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenStep('step-audit')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-emerald-400 cursor-pointer"
                          >
                            <FileSearch className="h-3.5 w-3.5 text-emerald-400" />
                            Upload Sanction Letter / Policy PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenStep('step-updates')}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-emerald-400 cursor-pointer"
                          >
                            <BellRing className="h-3.5 w-3.5 text-emerald-400" />
                            View Profile-Filtered Alerts
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-white/[0.08] bg-black/60 p-3.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                aria-label="Your reply" maxLength={1500}
                placeholder={chatState.stage === 'optimize' ? 'Ask about spending or savings…' : 'Write a reply…'}
                className="min-w-0 flex-1 rounded-full border border-white/15 bg-[#0d0d10] px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!inputValue.trim()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-black transition hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* RIGHT (~40%): Sticky Live Editable Profile Snapshot Card (Desktop) */}
          <div className="hidden lg:sticky lg:top-20 lg:col-span-5 lg:block">
            <ProfileSnapshotCard
              profile={profile}
              setProfile={setProfile}
              onSwitchToForm={() => setViewMode('form')}
              onOpenStep={onOpenStep}
            />
          </div>
        </div>
      )}

      {/* Mobile / Tablet Sticky Snapshot Bar + Slide-up Drawer */}
      {viewMode === 'chat' && (
        <>
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/15 bg-black/92 px-4 py-3 backdrop-blur-md lg:hidden">
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
              <div className="font-mono text-[11px] tabular-nums">
                <span className="text-zinc-400">IN </span>
                <strong className="text-white">{formatShortINR(totals.monthlyIncome)}</strong>
                <span className="mx-2 text-zinc-600">·</span>
                <span className="text-zinc-400">LEFT </span>
                <strong
                  className={
                    totals.surplusStatus === 'negative'
                      ? 'text-rose-400'
                      : totals.surplusStatus === 'warning'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                  }
                >
                  {formatShortINR(totals.monthlyLeft)}/mo
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black cursor-pointer"
              >
                <PanelRightOpen className="h-3.5 w-3.5" />
                Snapshot
              </button>
            </div>
          </div>

          {/* Mobile Drawer Spacer */}
          <div className="h-14 lg:hidden" />

          {mobileDrawerOpen && (
            <div className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-xs lg:hidden">
              <div className="max-h-[86vh] w-full overflow-y-auto rounded-t-3xl border-t border-white/15 bg-[#09090b] p-3">
                <ProfileSnapshotCard
                  profile={profile}
                  setProfile={setProfile}
                  onSwitchToForm={() => {
                    setMobileDrawerOpen(false);
                    setViewMode('form');
                  }}
                  onOpenStep={(step) => {
                    setMobileDrawerOpen(false);
                    onOpenStep(step);
                  }}
                  isMobileDrawer
                  onCloseMobile={() => setMobileDrawerOpen(false)}
                />
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
