import test from 'node:test';
import assert from 'node:assert/strict';
import { planTurn, promptFor } from './src/utils/assistant.js';
import { SAMPLE_PROFILE } from './src/data/mockData.js';

const turn = (text,stage='optimize') => planTurn({
  text,profile:SAMPLE_PROFILE,chatState:{stage},profileCompleted:stage==='optimize',messages:[],
});

test('a hypothetical salary never changes saved income',()=>{
  const r=turn('What if my salary drops to 45k?');
  assert.equal(r.nextProfile,SAMPLE_PROFILE);
  assert.equal(r.botMessage.aside,true);
});

test('questions during intake leave the active question intact',()=>{
  for(const stage of ['cash','loans_debt','income_spend','goal']) {
    const r=turn('Would 1 lakh be enough?',stage);
    assert.equal(r.nextProfile,SAMPLE_PROFILE);
    assert.equal(r.nextChatState.stage,stage);
  }
});

test('loan maths and edits stay outside generation',()=>{
  assert.equal(turn('What if I pay 2000 extra monthly?').botMessage.calculated,true);
  assert.equal(turn('Update salary to 80k').nextProfile.takeHomeIncome,80000);
  assert.equal(turn('What if I pay 2000 extra once?').botMessage.calculated,false);
});

test('only recent turns and selected figures enter model context',()=>{
  const history=Array.from({length:12},(_,i)=>({role:i%2?'bot':'user',text:String(i)}));
  const messages=promptFor(history,'Explain that',turn('Explain that'));
  assert.equal(messages.length,7);
  assert.equal(messages[1].content,'7');
  assert.equal(messages.at(-1).content,'Explain that');
  assert.ok(!JSON.stringify(messages).includes(SAMPLE_PROFILE.householdName));
});
