import { processChatTurn } from './chatFlow.js';
import { extractAmounts } from './chatParser.js';
import { analyse, loanCase } from './opportunities.js';
import { formatINR as money } from './financeEngine.js';

// Questions are read-only, including hypotheticals containing salary or loan figures.
export function planTurn({ text, profile, chatState, profileCompleted, messages, quick = false }) {
  const question = /[?？]|^(hi|hey|hello|namaste|how|what|why|when|where|which|can|could|would|will|is|are|do|does|should|tell me|explain|help me|suppose|imagine|if|kya|kaise|agar)\b|\b(what if|i wonder|worried|stressed|scared|overwhelmed|considering|thinking about)\b/i.test(text);
  const greetingWithFacts = /^(hi|hey|hello|namaste)\b/i.test(text) && !text.includes('?') && /\d/.test(text);
  const previous = [...messages].reverse().find(m => m.role === 'bot' && !m.aside);
  const next = () => processChatTurn({ text, profile, chatState, profileCompleted });
  if (quick) return next();
  const result = question && !greetingWithFacts ? null : next();
  const changed = result && (JSON.stringify(result.nextProfile) !== JSON.stringify(profile) ||
    JSON.stringify(result.nextChatState) !== JSON.stringify(chatState));
  if (changed || (result && /^(skip|none|continue|no|done|start profile|add loan|change goal|update savings)$/i.test(text))) return result;
  const a = analyse(profile);
  const loan = a.loans[0];
  const amount = extractAmounts(text)[0]?.value;
  let answer = '';
  let calculated = false;
  if (/^(hi|hey|hello|namaste)\b/i.test(text) && !text.includes('?')) {
    const name = text.match(/(?:i am|i['’]m|my name is)\s+([a-z]{2,20})/i)?.[1];
    answer = 'Hi' + (name ? ' ' + name : '') + '! What would you like to figure out today?';
  } else if (/prepay|extra|pay .*more/i.test(text) && amount && loan && !/once|lump|annual|yearly|one time/i.test(text)) {
    const c = loanCase(loan, amount);
    answer = 'On your ' + loan.type.toLowerCase() + ' loan, paying ' + money(amount) +
      ' extra every month toward principal could save ' + money(c.saved) + ' in interest and shorten repayment by ' + c.earlier +
      ' months. This assumes a constant rate and no prepayment fees.' + (amount > a.available ? ' That exceeds your recorded monthly surplus.' : '');
    calculated = true;
  } else if (/what.*(emi|instalment)|explain.*emi/i.test(text)) {
    answer = 'An EMI is your regular monthly loan payment. Part covers interest and the rest reduces the balance you owe. As that balance drops, less of each payment goes to interest.';
  } else if (/take.home|after tax|net salary/i.test(text)) {
    answer = 'Use what lands in your account after tax and payroll deductions. If your pay varies, an average of your last three deposits is a good starting point.';
  } else if (/emergency|buffer/i.test(text)) {
    answer = 'An emergency fund is cash you can reach quickly for surprises or a break in income.' +
      (profileCompleted ? ' Three months of your listed bills, loan payments and premium reserve comes to ' + money(a.essential * 3) + '.' : '');
    calculated = profileCompleted;
  } else if (profileCompleted && /left|surplus|balance|how much.*save/i.test(text)) {
    answer = 'Your monthly balance is ' + money(a.left) + ' before card repayments. ' + a.action;
    calculated = true;
  } else if (profileCompleted && /spend|cut back|waste/i.test(text)) {
    answer = a.spending;
    calculated = true;
  } else if (/how.*(save|saving)/i.test(text)) {
    answer = 'Start with your last month of spending. Which payment would you be happiest to drop? That gives you a realistic amount to set aside on payday.';
  } else if (/stress|scared|worried|overwhelmed/i.test(text)) {
    answer = 'That sounds tough. We can take this one payment at a time. Which bill or loan feels most urgent right now?';
  } else {
    answer = result?.botMessage.text || 'I can help with your budget, EMIs and savings. For open-ended questions, turn on free AI chat.';
  }
  return {
    nextProfile: profile, nextChatState: chatState, profileCompleted,
    botMessage: { role:'bot', id:'bot-'+Date.now(), aside:true, calculated, text:answer,
      chips: previous?.chips || [] },
  };
}

export function promptFor(messages, text, result) {
  const p = result.nextProfile;
  const a = analyse(p);
  const facts = {
    takeHome: p.takeHomeIncome || undefined,
    spending: p.householdBills + p.diningSubscriptions || undefined,
    emi: a.totalLoanEmi || undefined,
    remainingBeforeCardPayments: result.profileCompleted ? a.left : undefined,
    outstandingCard: a.cardRevolving || undefined,
    goal: p.goal || undefined,
    loans: a.loans.map(l=>[l.type,l.principal,l.annualRatePercent,l.totalMonths]).slice(0,4),
  };
  const instruction = 'You are FinanceGuru, a friendly Indian budgeting assistant. Respond to the last message in two short sentences. Use everyday language and answer directly. Match the user’s language. Never invent numbers, rates or eligibility. No product recommendations. Never request account details or claim to edit data. Amounts are INR. Known facts: ' + JSON.stringify(facts) + (/\bemi\b/i.test(text)?' EMI means equated monthly instalment.':'') +
    (result.botMessage.aside ? '' : ' Acknowledge the update briefly without asking a question. The app will ask the next question.');
  return [{role:'system',content:instruction}, ...messages.filter(m=>m.id!=='msg-welcome').slice(-5).map(m=>({
    role:m.role==='bot'?'assistant':'user', content:m.text.slice(0,420),
  })), {role:'user',content:text.slice(0,1500)}];
}
