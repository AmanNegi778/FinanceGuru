import {aiReady, startAI, browserReply, releaseAI} from '../ai/client.js';
import {Budget,Plan,LoanEditor,LowerEmi,Cards,Investing} from './Report';
import {cardTotals} from '../utils/cards';
import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, ArrowLeft, Check, LockKeyhole, Download, Plus, Menu, X } from 'lucide-react';
import { formatINR as rs } from '../utils/financeEngine';
import { analyse, comparePaths, loanCase, statementBalance, stress, verify } from '../utils/opportunities';
import { published, quarter, rateSource } from '../utils/aiHelper';
import { planTurn, promptFor } from '../utils/assistant.js';
import { CHAT_STAGES } from '../utils/chatFlow';
import './desk.css';

const hosted = import.meta.env.MODE === "pages";
const pages = { overview:'Overview', opportunities:'Opportunities', loans:'Loans', cards:'Cards', grow:'Grow money', benefits:'Benefits', protection:'Protection', tools:'Documents & tools', actions:'My actions' };
const pad = n => String(n).padStart(2,'0');
const date = months => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth()+months, 1).toLocaleString('en-IN',{month:'short',year:'numeric'});
};

function Seal() {
  return <svg viewBox="0 0 400 400" aria-hidden="true" className="rg-seal">
    {Array.from({length:56},(_,i)=><ellipse key={i} cx="200" cy="200" rx="189" ry="112" fill="none" stroke="currentColor" strokeWidth={.85} transform={'rotate('+i*180/(56)+' 200 200)'}/>)}
    <circle cx="200" cy="200" r="102" fill="none" stroke="currentColor" strokeWidth={1}/>
    <path d="M144 132h117m-117 39h117m-95-39c78 0 78 80-5 80l70 70" fill="none" stroke="currentColor" strokeWidth={13}/>
  </svg>;
}

function Field({ label, value, set, max=1000000000, min=0, step=1 }) {
  return <label className="rg-field">{label}
    <input type="number" min={min} max={max} step={step} value={value ?? ''} onChange={e=>{
      const n=e.target.value;
      set(n==='' ? '' : Math.min(max,Math.max(min,Number(n))));
    }}/>
  </label>;
}

function Rows({ items }) {
  return <dl className="rg-rows">{items.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
function Link({ href, children }) {
  return <a href={href} target="_blank" rel="noreferrer">{children} <ArrowUpRight size={15}/></a>;
}
function DownloadText({ text, name }) {
  return <a download={name+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(text)}><Download size={16}/> Save {name}</a>;
}
function About({ p, update }) {
  return <div className="rg-fields">
    <label className="rg-field">First name or household
      <input value={p.firstName || ''} maxLength={35} placeholder="Optional" onChange={e=>update({firstName:e.target.value})}/>
    </label>
    <Field label="Age in years" value={p.age} set={age=>update({age})} max={110}/>
    <label className="rg-tick"><input type="checkbox" checked={!!p.daughter} onChange={e=>update({daughter:e.target.checked})}/> I’m a guardian of a girl under 10</label>
  </div>;
}

function Conversation({ p, update, state, messages, respond, go, reset, completed }) {
  const [draft,setDraft]=useState('');
  const [available,setAvailable]=useState(hosted ? aiReady() : null);
  const [download,setDownload]=useState('');
  const loader=React.useRef(null);
  async function enableBrowserAI(){
    const controller=new AbortController();
    loader.current=controller;
    setNotice('');
    setDownload('Preparing AI…');
    try {
      await startAI(controller.signal,setDownload);
      setAvailable(true);
      setEnabled(true);
    } catch {
      if(!controller.signal.aborted) setNotice('This device could not load AI. Try a recent desktop browser with enough free memory. Guided chat is still available.');
    } finally {loader.current=null;setDownload('');}
  }
  const [enabled,setEnabled]=useState(true);
  const [pending,setPending]=useState('');
  const [notice,setNotice]=useState('');
  const transcript=React.useRef(null);
  const request=React.useRef(null);
  const input=React.useRef(null);
  const ready=state.stage==='optimize';
  const active=available && enabled;
  const last=messages.at(-1);
  const prompt=[...messages].reverse().find(m=>m.role==='bot' && !m.aside);
  useEffect(()=>{
    if(hosted) return ()=>{loader.current?.abort();request.current?.abort();};
    const check=new AbortController();
    fetch('/api/local-chat',{signal:check.signal}).then(r=>r.json())
      .then(data=>setAvailable(data.available===true)).catch(()=>setAvailable(false));
    return ()=>{check.abort(); request.current?.abort();};
  },[]);
  useEffect(()=>{
    const el=transcript.current;
    if(el) el.scrollTop=el.scrollHeight;
  },[messages,pending]);
  const send=async(raw,quick=false)=>{
    const text=raw.trim();
    if(!text || request.current) return;
    setDraft(''); setNotice('');
    const result=planTurn({text,profile:p,chatState:state,profileCompleted:completed,messages,quick});
    const bot=result.botMessage;
    if(active && bot.aside && !bot.calculated && !quick){
      const controller=new AbortController();
      request.current=controller;
      setPending(text);
      try{
        const messagesForAI=promptFor(messages,text,result);
        let data;
        if(hosted) data=await browserReply(messagesForAI,controller.signal);
        else {
        const res=await fetch('/api/local-chat',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({messages:messagesForAI}),
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(90000)])});
        if(!res.ok) throw Error();
        data=await res.json();
        }
        if(!data.reply?.trim()) throw Error();
        bot.text=data.reply.replace(/^\s*[-*]\s+/gm,'• ').replace(/\s*[—–]\s*|\s+-\s+/g,', ').replace(/([a-z])-(?=[a-z])/gi,'$1 ').replace(/\*\*/g,'');
        bot.ai=true;
      } catch {
        if(controller.signal.aborted) return;
        if(hosted) setAvailable(aiReady());
        setNotice('The local model could not reply. Showing a guided answer instead.');
      } finally {
        request.current=null;
        setPending('');
      }
      if(controller.signal.aborted) return;
    }
    respond(text,result);
    input.current?.focus({preventScroll:true});
  };
  const stop=()=>{request.current?.abort();if(hosted)setAvailable(aiReady());setDraft(pending);};
  return <section className="rg-intake">
    <div className="rg-side"><div className="rg-kicker">Personal review</div>
      <div className="rg-index">{CHAT_STAGES.map(({id,label},i)=><div key={id} className={id===state.stage?'here':''}>{pad(i+1)}　{label}</div>)}</div>
      <button onClick={()=>go('form')}>Enter figures manually ↗</button>
      <button onClick={()=>{stop();reset();}}>Start over</button>
    </div>
    <div className="rg-question fg-chat">
      <div className="fg-title">
        <img src={import.meta.env.BASE_URL+"financeguru.svg"} width="48" height="48" alt=""/>
        <div><h3>Ask FinanceGuru</h3><small>{active?'Free AI on this device':available===null?'Checking local AI…':'Guided chat'}</small></div>
        {available && <label><input type="checkbox" disabled={!!pending} checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Local AI</label>}
      </div>
      {hosted && !available && <div className="fg-install">
        <div><strong>{download || 'Want open ended AI replies?'}</strong>
        <small>Guided chat works instantly. Optional AI runs in your browser and downloads about 820 MB from this site and Hugging Face. Use WiFi and a device with enough free memory. Your messages stay on this device.</small></div>
        {download ? <button onClick={()=>loader.current?.abort()}>Cancel</button> : <button className="rg-primary" onClick={enableBrowserAI}>Enable free AI</button>}
      </div>}
      {available===false && !hosted && <details><summary>Enable free AI chat</summary><small>On the computer running FinanceGuru, run <code>npm run setup:ai</code> and refresh this page. The model downloads once (about 795 MB). Guided chat works while you wait.</small></details>}
      <div ref={transcript} className="fg-messages" role="log" aria-label="Conversation">
        {messages.map((m,i)=><div key={m.id+'-'+i} className={m.role==='user'?'fg-you':'fg-guru'}>
          <small>{m.role==='user'?'You':m.ai?'FinanceGuru · local AI':m.calculated?'FinanceGuru · calculated':'FinanceGuru'}</small>
          <p>{m.id==='msg-welcome'?'Hi, I’m FinanceGuru. What’s on your mind? You can ask a question, or tell me what comes in each month and where it goes.':m.text}</p>
        </div>)}
        {pending && <><div className="fg-you"><small>You</small><p>{pending}</p></div><small role="status">FinanceGuru is thinking…</small></>}
      </div>
      {notice && <small role="status">{notice}</small>}
      {last.aside && !ready && prompt && <details><summary>Resume my profile</summary><p>{prompt.text}</p></details>}
      <form onSubmit={e=>{e.preventDefault();send(draft)}}>
        <textarea ref={input} aria-label="Your reply" value={draft} maxLength={1500} rows={2} disabled={!!pending}
          placeholder="Ask about money, or tell me about your month…"
          onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send(draft);}}}/>
        <div><small>₹ 35k, 1.5L or 50,000</small>{pending?<button type="button" onClick={stop}>Stop</button>:<button className="rg-primary" disabled={!draft.trim()}>Send <ArrowRight size={18}/></button>}</div>
      </form>
      <div className="rg-choices">
        {messages.length===1 ? ['Start profile','What is an EMI?','How do I start saving?'].map(c=><button disabled={!!pending} key={c} onClick={()=>send(c,c==='Start profile')}>{c}</button>) :
          last.chips?.map(c=><button disabled={!!pending} key={c} onClick={()=>ready && c==='Compare schemes'?go('grow'):send(c,true)}>{c}</button>)}
      </div>
      <small><LockKeyhole size={14}/> {hosted?'Saved for this tab only.':'Saved in this browser.'} Leave out account numbers and IDs. Check AI answers against your report.</small>
      {ready && <><button className="rg-primary" onClick={()=>go('overview')}>View my report <ArrowRight/></button>
        <details><summary>Optional details for benefits</summary><About p={p} update={update}/></details></>}
      {messages.length>1 && <details><summary>Check recorded figures</summary>
        <Rows items={[['Income',rs(p.takeHomeIncome)],['Spending',rs(p.householdBills+p.diningSubscriptions)],['Loans',p.loans.length],['Card balance',rs(cardTotals(p).revolvingBalance)]]}/>
        <button onClick={()=>go('form')}>Edit figures ↗</button>
      </details>}
    </div>
  </section>;
}

function DidYouKnow({ go }) {
  const [extra,setExtra]=useState(2000);
  const example=loanCase({principal:3000000,annualRatePercent:8.5,remainingTenureYears:15},extra);
  return <section className="fg-story">
    <div className="rg-kicker">Did you know?</div>
    <h2>What could an extra {rs(extra)} a month do?</h2>
    <p>On a ₹30 lakh home loan at 8.5% with 15 years left, a little more toward principal each month could change your payoff date.</p>
    <div className="fg-example">
      <div><small>Interest you could save</small><b>{rs(example.saved)}</b></div>
      <div><small>Time you could get back</small><b>{example.earlier} months</b></div>
      <label>Extra monthly payment · {rs(extra)}
        <input type="range" min="500" max="10000" step="500" value={extra} onChange={e=>setExtra(+e.target.value)}/>
      </label>
    </div>
    <small>Illustration only. The rate and regular EMI stay fixed. Extra payments reduce principal immediately with no fees.</small>
    <h2>What can FinanceGuru find for you?</h2>
    <div className="fg-topics">
      <div><h3>Where did it go?</h3><p>See spending, EMIs and what remains after bills. Import a bank CSV to spot repeated charges.</p></div>
      <div><h3>Pay off debt or invest?</h3><p>Compare both paths with the same monthly budget, then see what a different bank rate could change.</p></div>
      <div><h3>Did it work?</h3><p>Save a plan and check the next statement against the balance you expected.</p></div>
    </div>
    <button className="rg-primary" onClick={()=>go('step-profile')}>Ask FinanceGuru <ArrowRight size={18}/></button>
  </section>;
}

function Ideas({ list, go, track, saved, openLoan }) {
  return <div className="rg-ideas">{list.map((item,i)=><article key={item.id}>
    <span className="rg-number">{pad(i+1)}</span>
    <div><h3>{item.title}</h3><p>{item.detail}</p>
      <div className="rg-links">
        {item.page!=='actions' && <button onClick={()=>item.loanId ? openLoan(item.loanId,item.amount) : go(item.page)}>Explore <ArrowRight size={15}/></button>}
        {item.amount ? null : saved(item.id) ? <button onClick={()=>go('actions')}><Check size={15}/> In my actions</button> :
          <button onClick={()=>track({...item,expected:item.cut ? item.baseline-item.cut : null})}><Plus size={15}/> Track this</button>}
      </div>
    </div><strong>{item.impact}</strong>
  </article>)}</div>;
}

function Overview({ p,a,go,...props }) {
  return <>
    <div className="rg-two">
      <div className="rg-lead"><div className="rg-kicker">{p.firstName || 'Household'}　/　{date(0)}</div>
        <h1>{a.left<0?'Monthly shortfall':'Left this month'}<br/><em>{rs(Math.abs(a.left))}</em></h1>
        <p>Before outstanding card repayments. {a.left>0 && 'That’s '+rs((a.takeHomeIncome-a.totalOutflow)*12-a.annualInsurancePremium)+' over twelve months if your budget stays the same.'}</p>
        <button className="rg-primary" onClick={()=>go('opportunities')}>See {a.ideas.length} opportunities <ArrowRight size={18}/></button>
      </div>
      <div className="fg-callout"><div className="rg-kicker">This month</div><Rows items={[['Take home pay',rs(a.takeHomeIncome)],['Expenses and EMIs',rs(a.totalOutflow)],['Insurance reserve',rs(a.premium)],['Card minimums entered',rs(cardTotals(p).minimum)],['After listed minimums',rs(a.left-cardTotals(p).minimum)]]}/><small>Check for missing payments before using this balance.</small></div>
    </div>
    <div className="rg-strip">{[['Liquid assets',p.cashUnknown?'Incomplete':rs(a.totalLiquidCash)],['Outstanding debt',rs(a.totalDebt)],['Loan interest ahead',rs(a.totalLoanRemainingInterest)],['EMIs / income',a.takeHomeIncome?Math.round(a.totalLoanEmi/a.takeHomeIncome*100)+'%':'N/A']].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
    <Budget p={p} a={a} go={go} update={props.update}/>
    <Plan p={p} a={a} go={go} {...props}/>
    <h2>Other checks for you</h2>
    <Ideas list={a.ideas.slice(0,3)} go={go} {...props}/>
    <div className="rg-links"><button onClick={()=>go('opportunities')}>All opportunities →</button><button onClick={()=>go('step-cashflow')}>Detailed cash flow ↗</button>
    <DownloadText name="monthly-review" text={['Monthly income '+rs(a.takeHomeIncome),'Balance before card payments '+rs(a.left),...a.ideas.map(x=>x.title+' · '+x.impact+'\n'+x.detail)].join('\n\n')}/></div>
  </>;
}

function Loans({ a, loan, choose, extra, setExtra, go, track, saved, update,p }) {
  const [quote,setQuote] = useState('');
  const [fee,setFee] = useState('');
  const editor=<LoanEditor {...{loan,p,update,choose}}/>;
  if (!loan) return editor;
  const c=loanCase(loan,extra,+quote,+fee);
  const id='loan-'+loan.id;
  const message=`Please send a written rate review for my ${loan.type.toLowerCase()} loan currently at ${loan.annualRatePercent}%. Please list the benchmark, spread, next reset, conversion charges and all applicable taxes. Can I pay ${rs(extra)} extra each month directly toward principal while keeping my regular EMI and shortening tenure? Please confirm minimums, charges and the revised schedule before making any change.`;
  return <>
    <div className="rg-choices">{a.loans.map((l,i)=><button className={loan.id===l.id?'selected':''} key={l.id} onClick={()=>choose(l.id)}>{i+1}. {l.type} · {rs(l.principal)}</button>)}</div>
    {editor}
    <LowerEmi {...{loan,a,extra,track,saved}}/>
    <div className="rg-two">
      <div><h2>{loan.type} loan</h2>
        <Rows items={[['Outstanding',rs(loan.principal)],['Annual rate',loan.annualRatePercent+'%'],['Remaining term',c.base.months+' months'],['Estimated EMI',rs(c.base.baseEmi)],['Next EMI · interest',rs(c.interest)],['Next EMI · principal',rs(c.principal)],['Remaining interest',rs(c.base.totalInterest)],['Total still payable',rs(c.base.totalPaid)]]}/>
        <button onClick={()=>go('form')}>Edit loan details ↗</button>
      </div>
      <div className="rg-paper"><div className="rg-kicker">If you pay extra every month</div>
        <h2>{rs(c.saved)} less interest</h2>
        <Field label="Extra principal per month (₹)" value={extra} max={loan.principal} set={n=>setExtra(+n)}/>
        <input aria-label="Extra principal" type="range" min="0" max={Math.min(loan.principal,Math.max(20000,extra))} step="100" value={extra} onChange={e=>setExtra(+e.target.value)}/>
        <div className="rg-choices">{[0,1000,2000,5000].map(n=><button key={n} onClick={()=>setExtra(Math.min(n,loan.principal))}>{rs(n)}</button>)}</div>
        <Rows items={[['Next payment',rs(c.base.baseEmi+c.paid)],['Principal after payment',rs(c.closing)],['Payoff month',date(c.base.months)+' → '+date(c.faster.months)],['Time saved',c.earlier+' months'],['Interest after change',rs(c.faster.totalInterest)]]}/>
        <p>Extra principal lowers the balance used to calculate next month’s interest. This assumes a constant rate, no fees, and the same regular EMI.</p>
        {extra>Math.max(0,a.available-cardTotals(p).minimum) && <p className="rg-warning">This exceeds your balance after recorded card minimums.</p>}
        {!!a.cardRevolving && <p className="rg-warning">Allow for your card payment before committing.</p>}
        <button className="rg-primary" disabled={!extra || extra>Math.max(0,a.available-cardTotals(p).minimum)} onClick={()=>track({id,loanId:loan.id,title:loan.type+' loan · '+rs(extra)+' extra',detail:loan.lender+' · '+rs(loan.principal)+' opening principal. Check the balance immediately after the next EMI and extra payment.',expected:c.closing,amount:extra,impact:rs(c.saved)+' projected interest reduction'})}>{saved(id)?'Replace tracked plan':'Track next payment'} <ArrowRight size={17}/></button>
      </div>
    </div>
    <h2>Would a better rate pay off?</h2>
    <p>Use a written quote from your bank or a competing lender. This comparison keeps the remaining term unchanged.</p>
    <div className="rg-fields"><Field label="Offered annual rate (%)" value={quote} set={setQuote} step={0.01} max={60}/><Field label="All switching costs (₹)" value={fee} set={setFee}/></div>
    {quote!=='' && fee!=='' && <Rows items={[['Revised EMI',rs(c.change.baseEmi)],['Net lifetime saving after fees',rs(c.net)],['Fee recovery from EMI difference',c.recovery<=c.base.months?c.recovery+' months':'Not within term']]}/>}
    <details><summary>Prepare a request for {loan.lender || 'your lender'}</summary><p>{message}</p><DownloadText text={message} name="bank-request"/></details>
    <div className="rg-links"><button onClick={()=>go('step-prepay')}>Annual lump sum & EMI reduction ↗</button><button onClick={()=>go('step-lender')}>Lender support ↗</button></div>
  </>;
}

function Grow({ a, p, go, loan, choose, track }) {
  const [budget,setBudget] = useState(Math.min(10000,Math.max(0,a.available-cardTotals(p).minimum)));
  const [years,setYears] = useState(5);
  const [rate,setRate] = useState(5);
  const [rates,setRates] = useState(published);
  useEffect(()=>{
    if(hosted) return;
    const abort=new AbortController();
    fetch('/api/savings-rates',{signal:abort.signal}).then(r=>r.json()).then(r=>{
      if(r.quarter===quarter() && a.schemes.every(([k])=>Number.isFinite(r[k]))) setRates(r);
    }).catch(()=>{});
    return ()=>abort.abort();
  },[]);
  const paths=comparePaths(loan,+budget,+years,+rate);
  return <>
    <h2>Where could {rs(budget)} a month go?</h2>
    <p>{a.action}</p>
    <div className="rg-fields"><Field label="Monthly amount (₹)" value={budget} set={setBudget}/><Field label="Years" value={years} min={1} max={40} set={setYears}/><Field label="Assumed annual return after tax (%)" value={rate} max={30} step={0.1} set={setRate}/></div>
    {budget>a.available && <p className="rg-warning">This is more than your remaining monthly income. Treat it as a hypothetical only.</p>}
    {a.cardRevolving>0 && <p>Card debt is separate. Paying {rs(Math.min(a.cardRevolving,+budget))} could avoid about {rs(Math.min(a.cardRevolving,+budget)*cardTotals(p).monthlyRatePercent/100)} in the next full month at {cardTotals(p).monthlyRatePercent}% before tax and fees.</p>}
    {loan && <div className="rg-choices">{a.loans.map(l=><button key={l.id} className={loan.id===l.id?'selected':''} onClick={()=>choose(l.id)}>{l.type} · {rs(l.principal)}</button>)}</div>}
    {years && budget!=='' && rate!=='' ? <div className="rg-table"><table><thead><tr><th>After {years} years</th><th>New assets</th><th>Loan left</th><th>Assets less loan</th></tr></thead><tbody>
      {paths.slice(0,loan?3:2).map((path,i)=><tr key={i}><td>{['Keep cash at 0%','Invest monthly','Prepay, then invest'][i]}</td><td>{rs(path.assets)}</td><td>{rs(path.debt)}</td><td>{rs(path.net)}</td></tr>)}
    </tbody></table></div> : <p>Complete the amounts to compare.</p>}
    <small>Equal monthly budgets. Only the selected loan is included. Freed EMIs follow the same saving strategy. Returns are hypothetical, rates fixed and prepayment fees excluded. Market investments can lose value.</small>
    {years>0 && budget!=='' && rate!=='' && <Investing {...{loan,a,p,go,track}} years={+years} budget={+budget} rate={+rate}/>}
    <h2>Government savings options</h2>
    <p>{p.goal && 'Goal · '+p.goal+' / '}Annual rates · {rates.quarter} {quarter()!==rates.quarter && '· Historical rates only. Check current figures.'}</p>
    {a.schemes.map(([k,title,note])=><article className="rg-line" key={k}><div><h3>{title}</h3><p>{note}</p></div><strong>{rates[k]}%</strong></article>)}
    <div className="rg-links"><Link href={rateSource}>National Savings Institute</Link><button onClick={()=>go('step-rescue')}>Compare asset yields ↗</button></div>
  </>;
}

function Protection({p,a,go,update}) {
  const [loss,L]=useState(100),[shock,S]=useState(0),[hike,H]=useState(0),[months,M]=useState(3);
  const result=stress(p,+loss,+shock,+hike,+months);
  return <>
    <h2>How long would cash last?</h2>
    <p>Test an income break, an emergency bill or a rate rise. Card repayments and new borrowing are excluded.</p>
    <div className="rg-fields">
      <Field label="Accessible cash (₹)" value={p.cashUnknown?'':p.assets.savingsCash} set={n=>update({cashUnknown:n==='',assets:{...p.assets,savingsCash:+n}})}/>
      <Field label="Income lost (%)" max={100} value={loss} set={L}/>
      <Field label="Emergency expense (₹)" value={shock} set={S}/>
      <Field label="Rate increase (percentage points)" value={hike} set={H} max={15} step={.25}/>
      <Field label="Months" min={1} max={120} value={months} set={M}/>
    </div>
    <Rows items={[['Monthly bills, EMIs & premium reserve',rs(a.essential)],['Extra EMI on floating loans',rs(result.extra)],['Revised monthly balance',rs(result.balance)],['After '+months+' months',result.after==null?'Enter cash':rs(result.after)],[ 'Cash runway at revised spending',result.after==null?'Unknown':a.savingsCash<shock?'Immediate gap':result.balance>=0?'No recurring deficit':((a.savingsCash-shock)/-result.balance).toFixed(1)+' months']]}/>
    <p>Assumes the EMI changes and the term stays fixed. Confirm rate type and insurance premiums in your profile.</p>
    <div className="rg-links"><button onClick={()=>go('form')}>Review insurance ↗</button><button onClick={()=>go('step-audit')}>Check a policy ↗</button></div>
  </>;
}

function Action({item,change,remove}) {
  const [actual,setActual]=useState(item.check?.actual??'');
  const [error,setError]=useState('');
  async function upload(file) {
    if(!file) return;
    setActual(''); setError('');
    try {
      const result=file.size<=500000 ? statementBalance(await file.text()) : null;
      if(result==null) throw Error();
      setActual(result);
    } catch { setError('Could not read a single principal balance. Check the CSV format or type the figure.'); }
  }
  return <article className="rg-action">
    <small>{item.date}　/　{item.check ? item.check.matched?'Figure matched':'Review difference':item.done?'Marked done':'To do'}</small>
    <h3>{item.title}</h3><p>{item.detail}</p><strong>{item.impact}</strong>
    {item.expected!=null ? <>
      <p>{item.cut?'Next month’s flexible spending target':'Expected closing principal'} · {rs(item.expected)}</p>
      {!item.cut && <details><summary>Import a statement excerpt</summary>
        <p>Use a CSV with a closing_principal column and one row from the next statement. Use plain digits without thousands separators. This file stays on your device.</p>
        <input type="file" accept=".csv" onChange={e=>upload(e.target.files[0])}/>
        {error && <p role="alert">{error}</p>}
      </details>}
      <Field label={item.cut?'Actual flexible spending (₹)':'Closing principal from statement (₹)'} value={actual} step={0.01} set={setActual}/>
      <button disabled={actual===''} onClick={()=>change({check:verify(item,actual)})}>Compare with target →</button>
      {item.check && <p role="status">Recorded {rs(item.check.actual)} · {rs(Math.abs(item.check.delta))} {item.check.delta>0?'above':item.check.delta<0?'below':'difference from'} target.
        {item.cut?' Change from baseline '+rs(item.baseline-item.check.actual)+'.':item.check.matched?' Within ₹2 rounding tolerance. This checks one balance only. Future savings remain projections.':' Check transaction dates, rate changes, fees and whether the lender posted an advance EMI.'}</p>}
    </> : <div><button onClick={()=>change({done:!item.done})}>{item.done?'Reopen':'Mark done'} <Check size={16}/></button></div>}
    <button className="rg-remove" onClick={remove}>Remove</button>
  </article>;
}

export default function Desk({ view,go,p,update,completed,demo,startDemo,reset,respond,state,messages,loanId,choose,extra,setExtra,children }) {
  const [menu,toggle]=useState(false);
  const a=analyse(p);
  const actions=p.actions || [];
  const loan=a.loans.find(l=>l.id===loanId)||a.loans[0];
  const saved=id=>actions.some(x=>x.id===id);
  const track=item=>{
    update({actions:[{...item,date:new Date().toLocaleDateString('en-IN')},...actions.filter(x=>x.id!==item.id)]});
    go('actions');
  };
  const openLoan=(id,n)=>{choose(id);setExtra(n??0);go('loans');};
  const props={a,p,go,track,saved,openLoan,loan,choose,extra,setExtra,update};
  const legacy=view==='form'||(view.startsWith('step-')&&view!=='step-profile');
  const home=view==='home';
  return <div className="rg-desk">
    <header><div className="rg-wrap rg-mast">
      <button className="rg-brand" onClick={()=>go('home')}><img src={import.meta.env.BASE_URL+"financeguru.svg"} className="rg-mark" alt=""/>FinanceGuru</button>
      {completed && <button className="rg-mobile" aria-label="Toggle menu" onClick={()=>toggle(!menu)}>{menu?<X/>:<Menu/>}</button>}
      <div className="rg-links">{demo && <span>Demo</span>}
        {completed && <button onClick={()=>go(view==='step-profile'?'overview':'step-profile')}>{view==='step-profile'?'My report':'Ask FinanceGuru'} ↗</button>}
        {!completed && !home && <button onClick={()=>go('home')}>Exit</button>}
        {completed && <button onClick={reset}>{demo?'Exit demo':'Reset'}</button>}
        {!completed && home && <button onClick={()=>go('step-profile')}>Start Profile <ArrowUpRight size={15}/></button>}
      </div>
    </div></header>
    {completed && !home && <nav className={menu?'open':''}><div className="rg-wrap">{Object.entries(pages).map(([id,title])=><button key={id} aria-current={view===id?'page':undefined} onClick={()=>{toggle(false);go(id);}}>{title}{id==='actions'&& actions.length?' ('+actions.length+')':''}</button>)}</div></nav>}
    <main className="rg-wrap rg-main" key={view}>
      {home && <section className="rg-cover">
        <div><div className="rg-kicker">A personal finance review for India</div>
          <h1>Earn the same.<br/><em>Keep more.</em></h1>
          <p>Talk to FinanceGuru about your budget. Spot repeated charges, compare loan payments and find government benefits that may fit your household.</p>
          <div className="rg-links"><button className="rg-primary" onClick={()=>go(completed?'overview':'step-profile')}>{completed?'Open my report':'Start Profile'} <ArrowRight size={19}/></button>
            {!completed && <button onClick={startDemo}>Explore a sample report ↗</button>}</div>
        </div>
        <div className="rg-print"><div className="rg-kicker">A home loan illustration</div><Seal/>
          <div className="rg-caption"><span>₹2,000 extra each month</span><b>Save ₹3.13 lakh in interest</b><span>Finish 21 months earlier</span>
          <small>₹30 lakh at 8.5% · 15 years left<br/>Constant rate, no fees, extra paid to principal.</small></div>
        </div>
      </section>}
      {home && <DidYouKnow go={go}/>}
      {view==='step-profile' && <Conversation {...{p,update,go,state,messages,respond,reset,completed}}/>}
      {view==='overview' && <Overview {...props}/>}
      {pages[view] && view!=='overview' && <div className="rg-heading"><div className="rg-kicker">Personal review　/　{date(0)}</div><h1>{pages[view]}</h1></div>}
      {view==='opportunities' && <><p>Work from the top down. Some choices use the same money. Compare them separately before you commit.</p><div className="rg-links"><button onClick={()=>go('form')}>Check for repeated charges with a bank CSV ↗</button></div><Ideas {...props} list={a.ideas}/></>}
      {view==='loans' && <Loans {...props} key={loan?.id}/>}
      {view==='cards' && <Cards {...props}/>}
      {view==='grow' && <Grow {...props}/>}
      {view==='protection' && <Protection {...props}/>}
      {view==='benefits' && <>
        <p>Optional details help narrow the list. These are screening results. Your provider will confirm eligibility and current terms.</p>
        <About p={p} update={update}/>
        {a.benefits.map(x=><article className="rg-action" key={x.title}><h3>{x.title}</h3><p>{x.reason}</p>
          <div className="rg-links"><Link href={x.link}>Official rules</Link><button onClick={()=>saved(x.title)?go('actions'):track({id:x.title,title:x.title,detail:x.reason,impact:'Confirm eligibility'})}>{saved(x.title)?'View action':'Track application'} →</button></div></article>)}
        {!a.benefits.length && <p>Enter your age or family details to check the selected schemes. Additional retirement exceptions and state programmes may apply.</p>}
        <div className="rg-links"><Link href="https://www.myscheme.gov.in/find-scheme">Search myScheme by state and income</Link><button onClick={()=>go('grow')}>Compare saving schemes →</button></div>
      </>}
      {view==='tools' && <div>{Object.entries({'step-audit':'Compare loan documents or check a health policy','step-lender':'Look up your lender and complaint channels','step-updates':'Review alerts and prepare bank emails','step-prepay':'Model a yearly lump sum or lower EMI','step-rescue':'Explore debt and savings calculations','step-cashflow':'Open cash flow charts',form:'Edit finances or import a bank CSV'}).map(([id,title])=><button key={id} className="rg-tool" onClick={()=>go(id)}>{title} <ArrowRight/></button>)}</div>}
      {view==='actions' && <>
        <p>Each action keeps the figures from the day you saved it. Compare a new statement against that plan. Replacing the plan starts a new check.</p>
        {!actions.length && <h2>No actions saved yet.</h2>}
        {actions.map(item=><Action key={item.id} item={item} change={patch=>update({actions:actions.map(x=>item.id===x.id?{...x,...patch}:x)})} remove={()=>update({actions:actions.filter(x=>x.id!==item.id)})}/>)}
        <button onClick={()=>go('opportunities')}>Explore opportunities →</button>
      </>}
      {legacy && <button onClick={()=>go(completed?'overview':'step-profile')}><ArrowLeft size={16}/> Back to {completed?'report':'conversation'}</button>}
    </main>
    {legacy && <div className="rg-legacy">{children}</div>}
    <footer className="rg-wrap"><span>FinanceGuru　/　India</span><strong>Created by Aman</strong><small>Educational estimates only. Verify rates, terms and eligibility with the provider.</small></footer>
  </div>;
}
