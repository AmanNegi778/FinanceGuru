import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, loanCase, matches, comparePaths, stress, statementBalance, verify } from './src/utils/opportunities.js';
import { SAMPLE_PROFILE, SAMPLE_BANK_CSV, EMPTY_PROFILE } from './src/data/mockData.js';
import { parseBankStatementCSV } from './src/utils/financeEngine.js';
import { INITIAL_CHAT_STATE, processChatTurn } from './src/utils/chatFlow.js';

const loan = { principal:3000000, annualRatePercent:8.5, remainingTenureYears:15 };
test('homepage example and next principal',()=>{
  const c = loanCase(loan,2000);
  assert.equal(c.base.baseEmi,29542);
  assert.equal(c.interest,21250);
  assert.equal(c.earlier,21);
  assert.equal(c.saved,312814);
  assert.equal(c.closing,2989708);
  assert.equal(loanCase(loan,0).saved,0);
});
test('fee recovery, no savings and capping the last repayment',()=>{
  assert.equal(loanCase(loan,0,8.5,2500).net,-2500);
  assert.equal(loanCase(loan,0,9,2000).recovery,Infinity);
  assert.ok(loanCase(loan,0,7.8,5000).recovery>0);
  assert.equal(loanCase({...loan,annualRatePercent:0},4000000).closing,0);
});
test('a full introductory sentence preserves debt and separate expenses',()=>{
  let r={nextProfile:{...EMPTY_PROFILE,takeHomeIncome:0,householdBills:0,diningSubscriptions:0},nextChatState:INITIAL_CHAT_STATE};
  for (const text of ['I’m Aman. I earn 85k, spend 25k and have a 30 lakh home loan','SBI 8.5% for 15 years','Continue','2L','Retirement']) {
    r=processChatTurn({text,profile:r.nextProfile,chatState:r.nextChatState});
  }
  assert.equal(r.profileCompleted,true);
  assert.equal(r.nextProfile.firstName,'Aman');
  assert.equal(r.nextProfile.householdBills,25000);
  assert.match(r.nextProfile.loans[0].lender,/SBI/);
  assert.equal(r.nextProfile.loans[0].principal,3000000);
  assert.equal(r.nextProfile.takeHomeIncome,85000);
});
test('reserve and scenario do not double count annual premiums',()=>{
  const a=analyse(SAMPLE_PROFILE);
  assert.equal(a.left,18167);
  assert.equal(stress(SAMPLE_PROFILE,0,0,0,3).after,100000+18167*3);
  assert.equal(stress({...SAMPLE_PROFILE,cashUnknown:true},100,0,0,3).after,null);
  assert.equal(stress(SAMPLE_PROFILE,100,0,0,1).balance,a.left-150000);
});
test('same budget and freed EMI are included in every path',()=>{
  const [cash,invest,prepay]=comparePaths(loan,2000,15,0);
  assert.equal(invest.net,cash.net);
  assert.ok(Math.abs(prepay.net-invest.net-loanCase(loan,2000).saved)<=1);
  assert.equal(comparePaths(null,10000,5,0)[1].assets,600000);
});
test('benefits have age boundaries',()=>{
  assert.equal(matches({age:50}).length,2);
  assert.equal(matches({age:51}).length,1);
  assert.equal(matches({age:71,daughter:true}).length,2);
  assert.equal(matches({}).length,0);
});
test('statement verification refuses ambiguous rows',()=>{
  assert.equal(statementBalance('closing_principal\n100000.50'),100000.5);
  assert.equal(statementBalance('closing_principal\n100\n200'),null);
  assert.equal(statementBalance('balance\n100'),null);
  assert.equal(verify({expected:500},''),null);
  assert.equal(verify({expected:500},502).matched,true);
  assert.equal(verify({expected:500},580).matched,false);
  assert.equal(verify({expected:500,cut:50},450).matched,true);
});
test('detect recurring subscriptions across months and exclude EMIs',()=>{
  const {recurring}=parseBankStatementCSV(SAMPLE_BANK_CSV);
  assert.deepEqual(recurring, [
    {label:'AMAZON PRIME',debit:3554,months:2},
    {label:'NETFLIX',debit:1149,months:2}
  ]);
  assert.ok(analyse({...SAMPLE_PROFILE,recurring}).ideas.some(i=>i.id.startsWith('repeat-')));
  assert.equal(parseBankStatementCSV('date,description,debit\n2026-02-01,Netflix,199\n2026-02-08,Netflix,199').recurring.length,0);
});
