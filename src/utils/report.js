import { simulateAmortization, calculateEMI } from './financeEngine.js';
import { accounts } from './cards.js';

export function paymentPlan(p,a,cut=0) {
  let remaining = Math.max(0,a.left+cut);
  const allocations=[];
  function spend(label,amount,page) {
    const value=Math.min(remaining,Math.max(0,amount));
    if(value>0) allocations.push({label,value,page});
    remaining-=value;
  }
  const cards=accounts(p).filter(c=>c.revolvingBalance>0).sort((x,y)=>y.monthlyRatePercent-x.monthlyRatePercent);
  for(const c of cards) spend('Minimum · '+c.issuer, Math.min(c.minimum||0,c.revolvingBalance),'cards');
  for(const c of cards) spend('Card balance · '+c.issuer,c.revolvingBalance-(c.minimum||0),'cards');
  if(p.cashUnknown) spend('Keep accessible until you check savings',remaining,'protection');
  else spend('Build the cash reserve',a.gap,'protection');
  const loan=[...a.loans].sort((x,y)=>y.annualRatePercent-x.annualRatePercent)[0];
  if(p.goal==='Pay off debt' && loan) spend('Extra principal · '+loan.type,loan.principal,'loans');
  if(p.goal==='Emergency fund'||p.goal==='Within a year') spend('Keep available for your goal',remaining,'protection');
  spend('Compare saving and investing',remaining,'grow');
  return { allocations, shortfall:Math.max(0,-a.left-cut), cardGap:Math.max(0,cards.reduce((t,c)=>t+Math.min(c.minimum||0,c.revolvingBalance),0)-Math.max(0,a.left+cut)) };
}

export function requiredPrincipal(loan,target,months) {
  const full=calculateEMI(loan.principal,loan.annualRatePercent,months/12);
  if (!full || target>=full) return 0;
  return Math.ceil(loan.principal*(1-Math.max(0,target)/full));
}

export function recast(loan,lump,months) {
  const amount=Math.min(loan.principal,Math.max(0,lump));
  const term=Math.max(1,Math.min(600,Math.round(months)));
  const base=simulateAmortization(loan.principal,loan.annualRatePercent,loan.remainingTenureYears);
  const revised=simulateAmortization(loan.principal-amount,loan.annualRatePercent,term/12);
  return {base,revised,reduction:base.baseEmi-revised.baseEmi,interestChange:revised.totalInterest-base.totalInterest,amount};
}

export function paymentSeries(loan,extra,lump,term) {
  const p=loan.principal;
  const rate=loan.annualRatePercent;
  const emi=calculateEMI(p,rate,loan.remainingTenureYears);
  const adjusted=calculateEMI(p-lump,rate,term/12);
  let base=p,faster=p,lower=p-lump;
  const rows=[];
  for(let i=0;i<=Math.min(600,Math.max(term,Math.round(loan.remainingTenureYears*12)));i++){
    rows.push({month:i,Current:Math.round(base),Extra:Math.round(faster),Revised:Math.round(lower)});
    base=Math.max(0,base*(1+rate/1200)-emi);
    faster=Math.max(0,faster*(1+rate/1200)-emi-extra);
    lower=Math.max(0,lower*(1+rate/1200)-adjusted);
  }
  return rows;
}

export function payoff(card,payment){
  const rate=card.monthlyRatePercent/100;
  let balance=card.revolvingBalance,interest=0;
  const rows=[{month:0,Balance:balance}];
  if(balance>0 && payment<=balance*rate) return {rows,months:null,interest:null};
  while(balance>0.005 && rows.length<=600) {
    interest+=balance*rate;
    balance=Math.max(0,balance*(1+rate)-payment);
    rows.push({month:rows.length,Balance:Math.round(balance)});
  }
  return {rows,months:balance>0.005?null:rows.length-1,interest:balance>0.005?null:Math.round(interest)};
}

export const banks=[
  {name:'State Bank of India', match:/^(sbi|state bank of india)\b/i,
    loan:['SBI lists MaxGain as a home loan overdraft option. Ask about access to parked funds and the rate difference versus your current loan.','https://sbi.co.in/documents/53471/263971/SBI%2B-%2BCPCR%2BBooklet%2B%28English%29_14.07.2025.pdf/0c820ebc-05f1-55e8-b065-1050d5b25936?t=1753164317645#page=12'],
    card:['SBI Card explains that paying less than the full amount can trigger charges from the transaction date. Check the finance charge and cash advance sections.','https://www.sbicard.com/en/most-important-terms-and-conditions.page']},
  {name:'HDFC Bank',match:/^hdfc(?: bank)?(?:$| cards?\b| credit\b| ltd\b| \()/i,
    loan:['HDFC publishes a conversion facility for changing the spread or switching schemes. Request the new spread, conversion cost and taxes in writing.','https://homeloans.hdfc.bank.in/conversion-fees'],
    card:['Compare your card variant with the HDFC charge schedule. Check the interest calculation example and how the minimum due is determined.','https://www.hdfcbank.com/content/bbp/repositories/723fb80a-2dde-42a3-9793-7ae1be57c87f/?path=%2FPersonal%2FPay%2FCards%2FCredit+Card%2FCredit+Card+Landing+Page%2FManage+Your+Credit+Cards+PDFs%2FMITC+1.64.pdf']},
  {name:'ICICI Bank',match:/^icici(?: bank)?(?:$| cards?\b| credit\b| ltd\b| \()/i,
    loan:['ICICI describes prepayment terms for floating rate home loans. Check whether your rate type and agreement qualify before paying extra.','https://www.icici.bank.in/personal-banking/loans/home-loan'],
    card:['ICICI explains revolving credit and how carrying a balance can affect new purchases. Check the current statement for the applicable rate.','https://www.icici.bank.in/personal-banking/cards/credit-card/faqs']},
  {name:'Axis Bank',match:/^axis(?: bank)?\b/i,
    loan:['Axis Super Saver allows surplus deposits to offset the loan balance used for interest. Compare withdrawal rules, fees and the quoted rate.','https://cugrendrer.axisbank.com/loans/home-loan/super-saver-home-loans'],
    card:['Look up the exact product in the Axis schedule of charges. Compare the annual fee, waiver conditions and interest on purchases with your statement.','https://cug.axisbank.com/docs/default-source/default-document-library/mitc-credit-cards.pdf']},
];

export function readTerms(text,card=false) {
  const fields=card ? {
    revolvingBalance:/^(?:total amount due|statement balance|outstanding balance|revolving balance)\b/i,
    minimum:/^(?:minimum (?:amount )?due|minimum payment)\b/i,
    limit:/^credit limit\b/i,
    annualFee:/^(?:annual|renewal) fee\b/i,
    monthlyRatePercent:/^(?:monthly (?:interest |finance )?rate|finance charges? per month)\b/i,
  }:{
    principal:/^(?:principal outstanding|outstanding principal|closing principal|loan balance)\b/i,
    annualRatePercent:/^(?:annual (?:interest )?rate|rate of interest|interest rate|roi)\b/i,
    months:/^(?:remaining (?:tenure|term|months)|tenure remaining)\b/i,
  };
  const found={};
  for (let line of text.split(/\r?\n/)){
    line=line.trim();
    const bank=banks.find(b=>b.match.test(line.replace(/^(?:bank|issuer|lender)(?: name)?\s*[:=]\s*/i,'')));
    if (bank) found.bank=bank.name;
    for(const [key,re] of Object.entries(fields)){
      if(!re.test(line)) continue;
      const match=line.replace(re,'').trim().match(/^(?:\((?:months|%|inr|₹)\))?\s*[:=,]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(%|months?|years?|p\.a\.?)?\s*$/i);
      if(!match) continue;
      let n=Number(match[1].replaceAll(',',''));
      if(key==='months' && /^year/i.test(match[2])) n*=12;
      if(!Number.isFinite(n)||n>1e10||n<0) continue;
      if(key==='months' && (!Number.isInteger(n)||n>600||n<1)) continue;
      if(key==='principal' && !n) continue;
      if(key.endsWith('Percent') && n>(card?10:60)) continue;
      if(match[2]==='%' && !key.endsWith('Percent')) continue;
      found[key]=n;
    }
  }
  return found;
}
