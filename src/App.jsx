import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Desk from './components/Desk';
import { SAMPLE_PROFILE, EMPTY_PROFILE, STEP_LINKS } from './data/mockData';
import {
  computeCashflowSnapshot,
  computeNextRupeeRescue,
  profileLender,
} from './utils/financeEngine';
import { estimateTaxSlab } from './utils/taxEstimator';
import { INITIAL_CHAT_STATE, createWelcomeMessages } from './utils/chatFlow';
import ProfileForm from './components/ProfileForm';
import CashflowSection from './components/CashflowSection';
import NextRupeeRescue from './components/NextRupeeRescue';
import LenderWatchdog from './components/LenderWatchdog';
import DocumentAuditor from './components/DocumentAuditor';
import PrepaymentSimulator from './components/PrepaymentSimulator';
import UpdatesAndActions from './components/UpdatesAndActions';

const profileStorage = () => import.meta.env.MODE === 'pages' ? window.sessionStorage : window.localStorage;
const STORAGE_KEY = 'rupeeguard_intake_v1';
const VALID_VIEWS = new Set(['home','form','overview','opportunities','loans','cards','grow','benefits','protection','tools','actions', ...STEP_LINKS.map((s) => s.id)]);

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
  sample.age = 36;
  sample.recurring = [{ label:'Netflix', debit:1149, months:2 }];
  sample.firstName = 'Sharma family';
  sample.goal = 'Pay off debt';
  sample.taxSlabAuto = true;
  sample.taxSlab = estimateTaxSlab(sample.takeHomeIncome, sample.taxRegime).rate;
  return sample;
}

function loadPersistedState() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = profileStorage().getItem(STORAGE_KEY);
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
  const [extraMonthly, setExtraMonthly] = useState(2000);
  const [annualLumpSum, setAnnualLumpSum] = useState(0);
  const [prepayMode, setPrepayMode] = useState('reduce-tenure');
  const [toast, setToast] = useState('');

  // Persist profile + chat intake in browser storage (zero server storage)
  useEffect(() => {
    if (demoLoaded) return;
    try {
      profileStorage().setItem(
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
      const isGatedStep = target !== 'home' && target !== 'step-profile' && target !== 'form';
      if (isGatedStep && !profileCompleted) {
        showToast('Finish your profile to see your report.');
        setCurrentView('step-profile');
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      setCurrentView(target);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [profileCompleted, showToast]
  );

  const handleTrySampleInChat = () => {
    const sample = createSampleProfile();
    setProfile(sample);
    setSelectedLoanId(sample.loans[0].id);
    setExtraMonthly(2000);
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

  const handleClearAll = () => {
    if (demoLoaded) {
      if (initialPersisted?.demoLoaded) profileStorage().removeItem(STORAGE_KEY);
      window.location.reload();
      return;
    }
    if (!window.confirm('Clear your saved profile, answers and tracked actions on this device?')) return;
    setCurrentView('step-profile');
    setAnnualLumpSum(0);
    setPrepayMode('reduce-tenure');
    try {
      profileStorage().removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setProfile(createFreshProfile());
    setProfileCompleted(false);
    setDemoLoaded(false);
    setSelectedLoanId('');
    setExtraMonthly(2000);
    setChatState(clone(INITIAL_CHAT_STATE));
    setChatMessages(createWelcomeMessages());
    showToast('Cleared previous entries and local storage.');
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

  function respond(text, result) {
    setProfile(result.nextProfile);
    setChatState(result.nextChatState);
    setProfileCompleted(result.profileCompleted);
    setChatMessages(prev => [...prev, { id: 'user-' + Date.now(), role:'user', text }, result.botMessage]);
  }

  function finishForm() {
    setProfileCompleted(true);
    setChatState({ stage:'optimize' });
    setChatMessages(prev=>[...prev, { id:'form-'+Date.now(), role:'bot',text:'Your figures are ready. You can add a goal or review your report.',chips:['Change goal','Add loan','Update savings'] }]);
    setCurrentView('overview');
    window.scrollTo(0,0);
  }

  return (
    <Desk view={currentView} go={navigateTo} p={profile}
      update={patch=>setProfile(prev=>({...prev,...patch}))} completed={profileCompleted}
      demo={demoLoaded} reset={handleClearAll} respond={respond}
      startDemo={()=>{handleTrySampleInChat();setCurrentView('overview');window.scrollTo(0,0);}}
      state={chatState} messages={chatMessages} loanId={selectedLoanId} choose={setSelectedLoanId}
      extra={extraMonthly} setExtra={setExtraMonthly}>
      {currentView==='form' && <div className="rg-form"><ProfileForm profile={profile}
        setProfile={fn=>setProfile(prev=>{
          const next=typeof fn==='function'?fn(prev):fn;
          if (prev.assets.savingsCash!==next.assets.savingsCash) next.cashUnknown=false;
          if (prev.diningSubscriptions!==next.diningSubscriptions) next.combinedSpend=false;
          return next;
        })} onDone={finishForm} onClearAll={handleClearAll}/></div>}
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
      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded bg-zinc-900 p-4 text-white">{toast}</div>}
    </Desk>
  );
}
