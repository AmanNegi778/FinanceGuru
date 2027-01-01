import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_PROFILE } from './src/data/mockData.js';
import { INITIAL_CHAT_STATE, processChatTurn } from './src/utils/chatFlow.js';
import { monthlyReview, quarter } from './src/utils/aiHelper.js';
import { readRates } from './rates.mjs';

function chat(...turns) {
  let profile = structuredClone(EMPTY_PROFILE);
  profile.takeHomeIncome = profile.householdBills = profile.diningSubscriptions = 0;
  profile.creditCard.monthlySpend = profile.assets.savingsCash = 0;
  let r = { nextProfile: profile, nextChatState: INITIAL_CHAT_STATE };
  for (const text of turns) {
    r = processChatTurn({ text, profile: r.nextProfile, chatState: r.nextChatState, profileCompleted: r.profileCompleted });
  }
  return r;
}

test('intro and one answer at a time', () => {
  assert.match(chat('Start profile','Hi I am Aman').botMessage.text, /Aman/);
  const r = chat('Hello','80k','30k','5k','No loans','1 lakh','Retirement');
  assert.equal(r.profileCompleted, true);
  assert.equal(r.nextProfile.assets.savingsCash, 100000);
  assert.equal(monthlyReview(r.nextProfile).left, 45000);
  assert.equal(monthlyReview(r.nextProfile).schemes[0][0], 'ppf');
});

test('combined total stays unclassified and a question cannot edit income', () => {
  const r = chat('I am Aman, salary 70k, expenses 30k, no loans','1L','Emergency fund','Where should I invest 10k?');
  assert.equal(r.nextProfile.combinedSpend, true);
  assert.equal(r.nextProfile.takeHomeIncome, 70000);
  assert.equal(r.nextProfile.diningSubscriptions, 0);
  assert.equal(r.profileCompleted, true);
});

test('repayments, rate, corrections and annual premium reserve', () => {
  const r = chat('I earn 60k pay rent 15k and food 5k','Home loan 40L at 8.6% for 15 yrs','Continue','None','Retirement','salary is 65k');
  const p = r.nextProfile;
  assert.equal(p.loans.length, 1);
  assert.equal(p.takeHomeIncome, 65000);
  assert.equal(p.householdBills, 15000);
  assert.equal(p.diningSubscriptions, 5000);
  const initial = monthlyReview(p).left;
  p.insurancePolicies = [{ active: true, annualPremium: 12000 }];
  assert.equal(monthlyReview(p).left, initial - 1000);
});

test('debt comes before new deposits', () => {
  const r = chat('80k salary, 30k bills, 10k lifestyle','Credit card','25k','Continue','Skip','Five years');
  assert.equal(r.profileCompleted, true);
  assert.match(monthlyReview(r.nextProfile).action, /card/);
});

test('deficit does not suggest a monthly investment', () => {
  const r = chat('30k salary, 35k bills, 5k lifestyle','No loans','None','Skip');
  assert.equal(monthlyReview(r.nextProfile).left, -10000);
  assert.match(monthlyReview(r.nextProfile).action, /gap/);
});

test('a loan can be added later', () => {
  const r = chat('80k','20k bills, 5k lifestyle','no loans','0','Retirement','Add loan','Home loan','10L','8%','5 years','Continue');
  assert.equal(r.nextProfile.loans.length, 1);
  assert.equal(r.nextChatState.stage, 'optimize');
});

test('rate table follows Indian fiscal columns and fails closed', () => {
  assert.equal(quarter(new Date('2026-12-31T18:31:00Z')), '2027-Q1');
  const row = a => '<tr>' + a.map(x => '<td>' + x + '</td>').join('') + '</tr>';
  const html = '<table>' + row(['', '2026- 2027']) + row(['', 'April-June','July-Sep','Oct-Dec','Jan-Mar']) +
    ['1 Year Time Deposit','5 Year Recurring Deposit','Public Provident Fund','5 Year National Savings Certificate']
      .map(name => row([name,6,6.5,7,7.5])).join('') + '</table>';
  assert.equal(readRates(html,'2026-Q4').td, 7);
  assert.equal(readRates(html,'2027-Q1').rd, 7.5);
  assert.equal(readRates(html,'2027-Q2'), null);
  assert.equal(readRates('Offline'), null);
});

test('itemised spending and natural denial of debt', () => {
  const r = chat('I make 60k, 15k rent, 5k groceries and 2k dining', 'I don’t have any loans or cards', 'None', 'Within a year');
  assert.equal(r.profileCompleted, true);
  assert.equal(monthlyReview(r.nextProfile).left, 38000);
});

test('zero income and annual packages are handled explicitly', () => {
  assert.equal(chat('12 LPA').nextProfile.takeHomeIncome, 0);
  const r = chat('No income','5k','0','No loans','none','Skip');
  assert.equal(r.profileCompleted, true);
  assert.equal(monthlyReview(r.nextProfile).left, -5000);
});
