import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentPlan, paymentSeries, recast, payoff, readTerms, requiredPrincipal, banks} from './src/utils/report.js';
import {cardTotals} from './src/utils/cards.js';
import {analyse} from './src/utils/opportunities.js';
import {SAMPLE_PROFILE} from './src/data/mockData.js';

const loan={principal:3000000,annualRatePercent:8.5,remainingTenureYears:15};
test('lower payment with longer term shows extra interest',()=>{
  const result=recast(loan,0,192);
  assert.ok(result.interestChange>0 && result.reduction>0);
  assert.equal(recast(loan,300000,180).revised.baseEmi,26588);
  assert.equal(recast(loan,5000000,120).revised.baseEmi,0);
});
test('target payment requires enough upfront principal even at zero interest',()=>{
  for(const rate of [0,8.5]) {
    const l={...loan,annualRatePercent:rate};
    const needed=requiredPrincipal(l,15000,180);
    assert.equal(recast(l,needed,180).revised.baseEmi,15000);
    assert.equal(requiredPrincipal(l,50000,180),0);
  }
});
test('loan lines finish without negative debt',()=>{
  const rows=paymentSeries(loan,2000,300000,192);
  assert.equal(rows[0].Revised,2700000);
  assert.equal(rows[159].Extra,0);
  assert.equal(rows[180].Current,0);
  assert.equal(rows.at(-1).Revised,0);
});
test('card payoff handles insufficient payments and caps the final instalment',()=>{
  const c={revolvingBalance:10000,monthlyRatePercent:3};
  assert.equal(payoff(c,300).months,null);
  assert.equal(payoff(c,10300).interest,300);
  assert.equal(payoff({...c,monthlyRatePercent:0},3000).months,4);
});
test('multiple cards use weighted costs and separate minimums',()=>{
  const p={...SAMPLE_PROFILE,creditCard:{issuer:'A',monthlySpend:3000,revolvingBalance:10000,monthlyRatePercent:3,minimum:500},additionalCards:[{issuer:'B',monthlySpend:4000,revolvingBalance:30000,monthlyRatePercent:4,minimum:1500}]};
  const a=analyse(p);
  assert.equal(a.cardMonthlySpend,7000);
  assert.equal(a.cardRevolving,40000);
  assert.equal(cardTotals(p).monthlyRatePercent,3.75);
  const under=paymentPlan(p,{...a,left:1700});
  assert.equal(under.cardGap,300);
  const plan=paymentPlan(p,a,1200);
  assert.equal(plan.allocations.reduce((t,x)=>t+x.value,0),a.left+1200);
  assert.equal(plan.allocations[2].label,'Card balance · B');
});
test('a deficit leaves nothing to allocate until it is covered',()=>{
  const a=analyse(SAMPLE_PROFILE);
  const plan=paymentPlan(SAMPLE_PROFILE,{...a,left:-3000},500);
  assert.equal(plan.shortfall,2500);
  assert.deepEqual(plan.allocations,[]);
});
test('statement reader allows only labelled terms and ignores identifiers',()=>{
  assert.deepEqual(readTerms('Bank: HDFC Bank\nPrincipal outstanding: ₹30,00,000\nRate of interest: 8.5%\nRemaining tenure: 15 years\nAccount: 12345678'),{bank:'HDFC Bank',principal:3000000,annualRatePercent:8.5,months:180});
  assert.deepEqual(readTerms('Issuer: SBI\nMinimum due: Rs. 1200\nMonthly rate: 3.5%\nCredit limit: 1,00,000\nCard number: 1234',true),{bank:'State Bank of India',minimum:1200,monthlyRatePercent:3.5,limit:100000});
  assert.deepEqual(readTerms('Annual rate: 39%\nMonthly rate: 42%',true),{});
  assert.ok(!banks.some(b=>b.match.test('ICICI Home Finance')));
});
