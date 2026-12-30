import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Home, Lock } from 'lucide-react';
import { SAMPLE_PROFILE, EMPTY_PROFILE, STEP_LINKS } from './data/mockData';
import {
  computeCashflowSnapshot,
  computeNextRupeeRescue,
  profileLender,
} from './utils/financeEngine';
import { estimateTaxSlab } from './utils/taxEstimator';
import { INITIAL_CHAT_STATE, createWelcomeMessages } from './utils/chatFlow';
import { TopHeader, HeroOverview } from './components/HeaderHero';
import MoneyBackdrop from './components/MoneyBackdrop';
import GuidedChatIntake from './components/GuidedChatIntake';
import CashflowSection from './components/CashflowSection';
import NextRupeeRescue from './components/NextRupeeRescue';
import LenderWatchdog from './components/LenderWatchdog';
import DocumentAuditor from './components/DocumentAuditor';
import PrepaymentSimulator from './components/PrepaymentSimulator';
import UpdatesAndActions from './components/UpdatesAndActions';

const STORAGE_KEY = 'rupeeguard_intake_v1';
const VALID_VIEWS = new Set(['home', ...STEP_LINKS.map((s) => s.id)]);

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function createFreshProfile() {
  const fresh = clone(EMPTY_PROFILE);
  fresh.takeHomeIncome = 0;
  fresh.householdBills = 0;
  fresh.diningSubscriptions = 0;
  fresh.taxRegime = 'new';
  fresh.taxSlab = estimateTaxSlab(0, 'new').rate;
  fresh.taxSlabAuto = true;
  fresh.creditCard.monthlySpend = 0;
  fresh.creditCard.revolvingBalance = 0;
  fresh.assets.savingsCash = 0;
  fresh.assets.fdAmount = 0;
  fresh.assets.bondAmount = 0;
  return fresh;
}

function createSampleProfile() {
  const sample = clone(SAMPLE_PROFILE);
  sample.taxSlabAuto = true;
  sample.taxSlab = estimateTaxSlab(sample.takeHomeIncome, sample.taxRegime).rate;
  return sample;
}

function loadPersistedState() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const initialPersisted = useMemo(() => loadPersistedState(), []);

  const [profile, setProfile] = useState(
    () => initialPersisted?.profile || createFreshProfile()
  );
  const [profileCompleted, setProfileCompleted] = useState(
    () => Boolean(initialPersisted?.profileCompleted)
  );
  const [demoLoaded, setDemoLoaded] = useState(
    () => Boolean(initialPersisted?.demoLoaded)
  );
  const [chatMessages, setChatMessages] = useState(
    () =>
      Array.isArray(initialPersisted?.chatMessages) &&
      initialPersisted.chatMessages.length > 0
        ? initialPersisted.chatMessages
        : createWelcomeMessages()
  );
  const [chatState, setChatState] = useState(
    () => initialPersisted?.chatState || clone(INITIAL_CHAT_STATE)
  );

  const [currentView, setCurrentView] = useState('home');
  const [selectedLoanId, setSelectedLoanId] = useState(
    () => initialPersisted?.profile?.loans?.[0]?.id || ''
  );
  const [extraMonthly, setExtraMonthly] = useState(5000);
  const [annualLumpSum, setAnnualLumpSum] = useState(0);
  const [prepayMode, setPrepayMode] = useState('reduce-tenure');
  const [toast, setToast] = useState('');

  // Persist profile + chat intake strictly in localStorage (zero server storage)
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          profile,
          profileCompleted,
          demoLoaded,
          chatMessages,
          chatState,
        })
      );
    } catch {
      // Ignore quota / private mode storage errors safely
    }
  }, [profile, profileCompleted, demoLoaded, chatMessages, chatState]);

  const snapshot = useMemo(() => computeCashflowSnapshot(profile), [profile]);
  const rescue = useMemo(
    () => computeNextRupeeRescue(profile, snapshot),
    [profile, snapshot]
  );
  const lenderProfiles = useMemo(
    () => profile.loans.map((loan) => profileLender(loan.lender)),
    [profile.loans]
  );

  useEffect(() => {
    if (profile.loans.length === 0) return;
    if (!profile.loans.some((l) => l.id === selectedLoanId)) {
      setSelectedLoanId(profile.loans[0].id);
    }
  }, [profile.loans, selectedLoanId]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  }, []);

  const navigateTo = useCallback(
    (viewId) => {
      const target = VALID_VIEWS.has(viewId) ? viewId : 'home';
      const isGatedStep = target !== 'home' && target !== 'step-profile';
      if (isGatedStep && !profileCompleted) {
        showToast('Complete Step 1 (Profile) first to unlock Steps 2 to 7.');
        setCurrentView('step-profile');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      setCurrentView(target);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [profileCompleted, showToast]
  );

  const handleStartProfile = () => {
    navigateTo('step-profile');
  };

  // Load sample family inside chat intake so user sees filled chat + snapshot immediately
  const handleTrySampleInChat = () => {
    const sample = createSampleProfile();
    setProfile(sample);
    setSelectedLoanId(sample.loans[0].id);
    setExtraMonthly(10000);
    setAnnualLumpSum(0);
    setPrepayMode('reduce-tenure');
    setDemoLoaded(true);
    setProfileCompleted(true);
    setChatState({
      stage: 'optimize',
      debtSkipped: false,
      awaitingLoanConfirm: false,
      pendingLoan: null,
      pendingCard: null,
    });
    setChatMessages([
      ...createWelcomeMessages().map((m) => ({ ...m, chips: [], showSampleButton: false })),
      {
        id: `user-demo-${Date.now()}`,
        role: 'user',
        text: 'Try Sample Family (Delhi NCR, ₹1.5L salary, Home & Education loans)',
      },
      {
        id: `bot-demo-${Date.now() + 1}`,
        role: 'bot',
        text: 'Loaded the Sharma Family sample profile: ₹1,50,000/mo take-home, Home loan (₹50L at 8.6%), Education loan (₹8L at 10.5%), and ₹80K unpaid card balance. Try a quick prepayment check or jump to any tool below.',
        chips: [],
        showOptimizeActions: true,
      },
    ]);
    showToast('Loaded Sample Family profile. Edit any field inline or explore tools.');
  };

  // Hero "Explore Live Demo" button loads sample and opens Cashflow dashboard
  const handleLoadDemoFromHome = () => {
    handleTrySampleInChat();
    setCurrentView('step-cashflow');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleClearAll = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setProfile(createFreshProfile());
    setProfileCompleted(false);
    setDemoLoaded(false);
    setSelectedLoanId('');
    setExtraMonthly(5000);
    setChatState(clone(INITIAL_CHAT_STATE));
    setChatMessages(createWelcomeMessages());
    showToast('Cleared previous entries and local storage.');
  };

  const handleQuickPrepay = (extraAmt) => {
    setProfileCompleted(true);
    if (profile.loans[0]?.id) setSelectedLoanId(profile.loans[0].id);
    setExtraMonthly(Math.max(0, Number(extraAmt) || 5000));
    setPrepayMode('reduce-tenure');
    setCurrentView('step-prepay');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAddDemoHfc = () => {
    setProfile((prev) => ({
      ...prev,
      loans: [
        ...prev.loans,
        {
          id: `loan-hfc-${Date.now()}`,
          type: 'Home',
          lender: 'LIC Housing Finance (HFC)',
          rateType: 'Floating',
          sanctionYear: 2026,
          occupancy: 'self-occupied',
          principal: 2500000,
          annualRatePercent: 8.95,
          remainingTenureYears: 15,
        },
      ],
    }));
    showToast('Added LIC Housing Finance (HFC). Routed to NHB GRIDS.');
  };

  const stepIndex = STEP_LINKS.findIndex((s) => s.id === currentView);
  const prevStep = stepIndex > 0 ? STEP_LINKS[stepIndex - 1] : null;
  const nextStep =
    stepIndex >= 0 && stepIndex < STEP_LINKS.length - 1
      ? STEP_LINKS[stepIndex + 1]
      : null;

  return (
    <div className="relative flex min-h-screen flex-col bg-[#020503] text-white">
      <MoneyBackdrop />
      <div className="relative z-10 flex min-h-screen flex-col">
        <TopHeader onNavigate={navigateTo} />

        <main className="flex-1">
          {currentView === 'home' && (
            <HeroOverview
              profileCompleted={profileCompleted}
              onStartProfile={handleStartProfile}
              onLoadDemo={handleLoadDemoFromHome}
              onOpenStep={navigateTo}
            />
          )}

          {currentView !== 'home' && (
            <div key={currentView} className="animate-fade-in">
              {/* Sub-bar visible only inside active pages after clicking Start */}
              <div className="border-b border-white/10 bg-black/55 backdrop-blur-sm">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
                  <button
                    type="button"
                    onClick={() => navigateTo('home')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Home</span>
                  </button>

                  {profileCompleted ? (
                    <nav
                      aria-label="Report steps"
                      className="no-scrollbar flex items-center gap-1 overflow-x-auto"
                    >
                      {STEP_LINKS.map((step, idx) => {
                        const isActive = currentView === step.id;
                        const isDone = stepIndex > idx;
                        return (
                          <button
                            key={step.id}
                            type="button"
                            onClick={() => navigateTo(step.id)}
                            className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                              isActive
                                ? 'bg-white text-black font-semibold'
                                : isDone
                                ? 'text-emerald-400 hover:bg-white/5'
                                : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            {isDone && !isActive && <Check className="h-3 w-3" />}
                            <span>{step.short}</span>
                          </button>
                        );
                      })}
                    </nav>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-zinc-400">
                      <Lock className="h-3 w-3" />
                      STEPS 2 TO 7 LOCKED
                    </span>
                  )}

                  {demoLoaded && profileCompleted && (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                      DEMO FAMILY
                    </span>
                  )}
                </div>
              </div>

              {currentView === 'step-profile' && (
                <GuidedChatIntake
                  profile={profile}
                  setProfile={(updater) => {
                    setDemoLoaded(false);
                    setProfile(updater);
                  }}
                  chatMessages={chatMessages}
                  setChatMessages={setChatMessages}
                  chatState={chatState}
                  setChatState={setChatState}
                  profileCompleted={profileCompleted}
                  onMarkComplete={() => setProfileCompleted(true)}
                  onTrySampleFamily={handleTrySampleInChat}
                  onClearAll={handleClearAll}
                  onOpenStep={navigateTo}
                  onQuickPrepay={handleQuickPrepay}
                />
              )}

              <div className="rg-dark-surface">
                {currentView === 'step-cashflow' && profileCompleted && (
                  <CashflowSection snapshot={snapshot} />
                )}

                {currentView === 'step-rescue' && profileCompleted && (
                  <NextRupeeRescue rescue={rescue} />
                )}

                {currentView === 'step-lender' && profileCompleted && (
                  <LenderWatchdog
                    loans={profile.loans}
                    lenderProfiles={lenderProfiles}
                    onAddDemoHfc={handleAddDemoHfc}
                  />
                )}

                {currentView === 'step-audit' && profileCompleted && (
                  <DocumentAuditor loans={profile.loans} />
                )}

                {currentView === 'step-prepay' && profileCompleted && (
                  <PrepaymentSimulator
                    loans={profile.loans}
                    selectedLoanId={selectedLoanId}
                    setSelectedLoanId={setSelectedLoanId}
                    extraMonthly={extraMonthly}
                    setExtraMonthly={setExtraMonthly}
                    annualLumpSum={annualLumpSum}
                    setAnnualLumpSum={setAnnualLumpSum}
                    prepayMode={prepayMode}
                    setPrepayMode={setPrepayMode}
                  />
                )}

                {currentView === 'step-updates' && profileCompleted && (
                  <UpdatesAndActions
                    profile={profile}
                    snapshot={snapshot}
                    rescue={rescue}
                    lenderProfiles={lenderProfiles}
                    selectedLoanId={selectedLoanId}
                    extraMonthly={extraMonthly}
                  />
                )}
              </div>

              {currentView !== 'step-profile' && profileCompleted && (
                <div className="border-t border-white/10 bg-black/55 backdrop-blur-sm">
                  <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6 lg:px-8">
                    {prevStep ? (
                      <button
                        type="button"
                        onClick={() => navigateTo(prevStep.id)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>
                          Step {prevStep.num}: {prevStep.short}
                        </span>
                      </button>
                    ) : (
                      <span />
                    )}

                    {nextStep ? (
                      <button
                        type="button"
                        onClick={() => navigateTo(nextStep.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-zinc-200 cursor-pointer"
                      >
                        <span>
                          Next: Step {nextStep.num}, {nextStep.label}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigateTo('home')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 cursor-pointer"
                      >
                        <Home className="h-4 w-4" />
                        <span>Back to Home</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        <footer className="border-t border-white/10 bg-black/60 backdrop-blur-sm py-5">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
            <span className="font-mono text-xs font-semibold text-zinc-300">RupeeGuard</span>
            <p className="text-xs text-zinc-500">
              Educational arithmetic & public rule literacy tool only. Not SEBI registered investment advice.
            </p>
          </div>
        </footer>

        {toast && (
          <div className="animate-fade-in fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-zinc-900 px-5 py-2.5 text-xs font-medium text-white shadow-2xl">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
