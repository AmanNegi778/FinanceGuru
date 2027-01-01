import React,{useState} from 'react';
import {ResponsiveContainer,LineChart,Line,CartesianGrid,XAxis,YAxis,Tooltip,Legend,PieChart,Pie,Cell} from 'recharts';
import {formatINR as rs,formatCompactINR as compact,profileLender} from '../utils/financeEngine';
import {banks,readTerms,paymentPlan,paymentSeries,recast,payoff,requiredPrincipal} from '../utils/report';
import {accounts,cardTotals} from '../utils/cards';
import {comparePaths} from '../utils/opportunities';
import './report.css';

const colors=['#164e40','#b6762c','#4973a3','#945776','#779087','#afd473'];
function Curve({rows,series,unit='Month'}) {
  return <div className="fg-curve" aria-label={series.join(' versus ')}>
    <ResponsiveContainer width="100%" height={265} minWidth={0}>
      <LineChart data={rows} margin={{top:18,right:20,bottom:0,left:0}}>
        <CartesianGrid vertical={false} stroke="#d9dfd5" strokeDasharray="3 5"/>
        <XAxis dataKey="month" minTickGap={24} tickFormatter={m=>m+(unit==='Year'?'y':'m')}/>
        <YAxis width={78} tickFormatter={n=>compact(n)}/>
        <Tooltip formatter={v=>rs(v)} labelFormatter={v=>unit+' '+v}/>
        <Legend/>
        {series.map((name,i)=><Line key={name} dataKey={name} stroke={colors[i]} strokeWidth={2.6} dot={rows.length<12} isAnimationActive={false}/>)}
      </LineChart>
    </ResponsiveContainer>
  </div>;
}
function Num({label,value,onChange,max=1e9,step=1,min=0,required=false}){
  return <label className="rg-field">{label}<input type="number" required={required} min={min} step={step} max={max} value={value??''} onChange={e=>onChange(e.target.value===''?'':Math.max(0,Math.min(+e.target.value,max)))}/></label>;
}
function Stats({pairs}) {
  return <div className="fg-stats">{pairs.map(([title,value])=><div key={title}><small>{title}</small><b>{value}</b></div>)}</div>;
}

export function Budget({a,p,go,update}) {
  const [period,setPeriod]=useState(1);
  const [focused,setFocused]=useState(null);
  const surplus=a.takeHomeIncome*period-a.totalOutflow*period-(period===12?a.annualInsurancePremium:a.premium);
  const data=[
    [p.combinedSpend?'Combined spending':'Household bills',a.householdBills,'form'],
    ['Loan payments',a.totalLoanEmi,'loans'],['Flexible spending',a.diningSubscriptions,'form'],
    ['New card spending',a.cardMonthlySpend,'cards'],['Insurance reserve',period===12?a.annualInsurancePremium/12:a.premium,'protection'],
    ['Remaining',Math.max(0,surplus)/period,'grow']
  ].map(([name,value,page],i)=>({name,value:value*period,page,color:colors[i]})).filter(x=>x.value>0);
  const total=data.reduce((t,d)=>t+d.value,0);
  const selected=data.find(d=>d.name===focused);
  return <section className="fg-block">
    <div className="fg-row"><h2>Where your money goes</h2><div className="rg-choices">{[1,12].map(n=><button key={n} aria-pressed={period===n} onClick={()=>setPeriod(n)}>{n===1?'Monthly':'Annual'}</button>)}</div></div>
    <div className="fg-grid">
      <div className="fg-ring">
        {total>0 && <ResponsiveContainer width="100%" height={300} minWidth={0}><PieChart>
          <Pie data={data} dataKey="value" innerRadius="68%" outerRadius="96%" stroke="#f8f7f0" strokeWidth={3} isAnimationActive={false}
            onMouseEnter={(_,i)=>setFocused(data[i].name)} onMouseLeave={()=>setFocused(null)} onClick={(_,i)=>go(data[i].page)}>
            {data.map(d=><Cell key={d.name} fill={d.color} opacity={selected&&selected!==d?0.48:1} cursor="pointer"/>)}
          </Pie>
        </PieChart></ResponsiveContainer>}
        <div><small>{selected?.name||'Take home income'}</small><strong>{rs(selected?.value??a.takeHomeIncome*period)}</strong>
          <small>{selected?Math.round(100*selected.value/total)+'% of chart':period===1?'each month':'over 12 months'}</small></div>
      </div>
      <div><small>Choose a category to see the details.</small>
        {data.map(d=><button key={d.name} className="fg-category" onMouseEnter={()=>setFocused(d.name)} onFocus={()=>setFocused(d.name)} onBlur={()=>setFocused(null)} onMouseLeave={()=>setFocused(null)} onClick={()=>go(d.page)}>
          <i style={{background:d.color}}/>{d.name}<span>{(100*d.value/total).toFixed(1)}%</span><b>{rs(d.value)}</b> ↗</button>)}
        <small>{surplus<0?'Spending exceeds income by '+rs(-surplus)+'. Percentages show shares of spending.':'Percentages use recorded income.'} Includes a reserve for annual premiums. Card repayments come out of the remaining balance. Annual figures assume this month repeats.</small>
        <button onClick={()=>go('form')}>Edit spending or import CSV ↗</button>
      </div>
    </div>
    {p.combinedSpend && <div className="fg-callout"><h3>Separate bills from optional spending</h3>
      <p>How much of your {rs(a.householdBills)} spending total is flexible? This keeps your total unchanged.</p>
      <form onSubmit={e=>{e.preventDefault();const amount=+e.target.elements.flex.value;update({householdBills:a.householdBills-amount, diningSubscriptions:amount,combinedSpend:false});}}>
        <label className="rg-field">Flexible amount (₹)<input name="flex" type="number" min="0" max={a.householdBills} required/></label>
        <button className="rg-primary">Save breakdown</button>
      </form></div>}
  </section>;
}

export function Plan({a,p,go,track,saved,openLoan}) {
  const [percent,setPercent]=useState(10);
  const cut=Math.round(a.diningSubscriptions*percent/100);
  const {allocations,shortfall,cardGap}=paymentPlan(p,a,cut);
  const extra=Math.max(0,a.left+cut)-a.available;
  const cards=accounts(p);
  const minimumMissing=cards.some(c=>c.revolvingBalance>0 && !c.minimum);
  const planText=allocations.map(x=>x.label+' '+rs(x.value)).join(' · ');
  return <section className="fg-block">
    <div className="rg-kicker">Your plan for this month</div>
    <h2>{shortfall?'Close a gap of '+rs(shortfall):'How to use '+rs(a.available+extra)}</h2>
    <div className="fg-grid">
      <div className="fg-callout">
        <h3>{a.diningSubscriptions?'What if you trimmed flexible spending?':'Your recorded budget'}</h3>
        {a.diningSubscriptions>0 && <label>Reduce {rs(a.diningSubscriptions)} by {percent}%
          <input type="range" min="0" max="100" step="5" value={percent} onChange={e=>setPercent(+e.target.value)}/></label>}
        <Stats pairs={[[ 'Monthly reduction',rs(cut)],['Annual reduction',rs(cut*12)],['Revised balance',rs(a.left+cut)]]}/>
        <p>{cut?'A target of '+rs(a.diningSubscriptions-cut)+' for flexible spending would free this amount. Check which purchases you can actually skip.':'Your current balance uses only recorded figures. No cuts are assumed.'}</p>
        {cut>0 && <button onClick={()=>track({id:'flex-target',title:'Flexible spending target',detail:'Compare next month with the current '+rs(a.diningSubscriptions)+' baseline.',impact:rs(cut)+' possible monthly reduction',cut,baseline:a.diningSubscriptions,expected:a.diningSubscriptions-cut})}>{saved('flex-target')?'Replace spending target':'Track spending target'} →</button>}
      </div>
      <div>
        <h3>{allocations.length?'One way to divide the balance':'Review commitments first'}</h3>
        <p>Each rupee is counted once. This example covers recorded card dues first, then a reserve for three months of essentials, then your goal.</p>
        {allocations.map((x,i)=><button className="fg-category" key={i} onClick={()=>go(x.page)}>{i+1}. {x.label}<b>{rs(x.value)}</b> ↗</button>)}
        {shortfall>0 && <button onClick={()=>go('form')}>Review bills and expenses ↗</button>}
        {minimumMissing && <p className="rg-warning">At least one card minimum is missing. Check each statement before using this plan.</p>}
        {cardGap>0 && <p className="rg-warning">Your balance falls {rs(cardGap)} short of the listed minimum payments. Contact the issuer before the due date.</p>}
        {allocations.length>0 && <button className="rg-primary" onClick={()=>track({id:'monthly-allocation',title:'My monthly allocation',detail:planText,impact:rs(cut)+' planned reduction in spending'})}>{saved('monthly-allocation')?'Replace saved plan':'Save my plan'} →</button>}
      </div>
    </div>
    <h2>Explore your accounts</h2>
    <div className="fg-accounts">
      {a.loans.map(l=><button key={l.id} onClick={()=>openLoan(l.id,Math.min(2000,a.available))}><small>{l.lender||'Add bank'}</small><h3>{l.type} loan ↗</h3><strong>{rs(l.monthlyEmi)} EMI</strong><small>{rs(l.principal)} outstanding · {l.annualRatePercent}%</small>Lower my EMI or finish sooner</button>)}
      {!a.loans.length && <button onClick={()=>go('loans')}><h3>Add a loan ↗</h3>Calculate EMIs and compare rates</button>}
      <button onClick={()=>go('cards')}><small>{cards.length>1?cards.length+' accounts':'Statement review'}</small><h3>Credit cards ↗</h3><strong>{rs(a.cardRevolving)} carried</strong><small>{rs(a.cardMonthlySpend)} monthly purchases</small>Check fees and payoff time</button>
      <button onClick={()=>go('grow')}><small>{p.goal||'Set a horizon'}</small><h3>Investments ↗</h3><strong>{rs(a.totalLiquidCash)} listed</strong><small>Cash, FDs and bonds</small>Compare saving and investing</button>
    </div>
  </section>;
}

function BankInfo({name,card,home}) {
  const bank=banks.find(b=>b.match.test(name.trim()));
  const entry=card?bank?.card:home?bank?.loan:null;
  const info=profileLender(name);
  return <div className="fg-bank">
    <div className="rg-kicker">{bank?.name || (info.matchedFromDirectory?info.matchedName:'Bank information')}</div>
    {entry ? <><p>{entry[0]}</p><a href={entry[1]} target="_blank" rel="noreferrer">Read published terms ↗</a></> :
      <p>{name?'No verified product guide for this selection. ':'Enter your bank to look up a guide. '}{card?'Check the statement rate, minimum, annual fee and waiver conditions.':'Ask about prepayment limits, revised EMIs and conversion costs.'}</p>}
    <small>Published guidance only. FinanceGuru has no access to your bank account or private offers. Confirm current terms with the issuer.</small>
  </div>;
}

function Terms({card=false,apply}) {
  const [text,set]=useState('');
  const fields=readTerms(text,card);
  const labels={bank:'Institution',principal:'Outstanding principal',months:'Months left',annualRatePercent:'Annual rate',revolvingBalance:'Statement balance',minimum:'Minimum due',limit:'Credit limit',annualFee:'Annual fee',monthlyRatePercent:'Monthly rate'};
  return <details><summary>Read figures from a statement</summary>
    <small>Paste only the labelled amounts, one per line, or choose a plain text excerpt. Remove names, card numbers and account identifiers. Only recognised fields you accept are saved.</small>
    <textarea maxLength={30000} aria-label="Statement excerpt" rows={5} value={text} onChange={e=>set(e.target.value)}
      placeholder={card?'Issuer: SBI\nStatement balance: 20000\nMinimum due: 1200\nMonthly rate: 3.5%':'Bank: HDFC Bank\nPrincipal outstanding: 3000000\nRate of interest: 8.5%\nRemaining tenure: 180 months'}/>
    <input type="file" accept=".txt,text/plain" onChange={async e=>{const file=e.target.files[0];if(file)set(await file.slice(0,30000).text());}}/>
    {text && !Object.keys(fields).length && <p>No supported labels found. Enter the amounts manually.</p>}
    {Object.keys(fields).length>0 && <>
      <dl className="rg-rows">{Object.entries(fields).map(([key,v])=><div key={key}><dt>{labels[key]}</dt><dd>{key==='bank'||key==='months'?v:key.endsWith('Percent')?v+'%':rs(v)}</dd></div>)}</dl>
      {card && <small>Use only the balance being carried forward. Exclude any purchases already paid in full.</small>}
      <button type="button" onClick={()=>{apply(fields);set('');}}>Use these figures →</button>
    </>}
  </details>;
}

function Institution({value,set,card=false}) {
  return <label className="rg-field">{card?'Card issuer':'Bank or lender'}
    <input list="fg-banks" maxLength={72} value={value} onChange={e=>set(e.target.value)} placeholder="Choose or type a name"/>
    <datalist id="fg-banks">{banks.map(b=><option key={b.name} value={b.name}/>)}</datalist>
  </label>;
}

export function LoanEditor({p,loan,update,choose}) {
  const [mode,setMode]=useState(loan?'':'new');
  const [fields,setFields]=useState({type:'Home',rateType:'Floating',bank:''});
  const change=patch=>setFields(old=>({...old,...patch}));
  function begin(edit){
    setMode(edit?'edit':'new');
    setFields(edit ? {type:loan.type,rateType:loan.rateType||'Floating',bank:loan.lender==='Unspecified Lender'?'':loan.lender,principal:loan.principal,annualRatePercent:loan.annualRatePercent,months:Math.round(loan.remainingTenureYears*12)} : {type:'Home',rateType:'Floating',bank:''});
  }
  function save(e){
    e.preventDefault();
    const edit=mode==='edit';
    const next={...(edit?p.loans.find(l=>l.id===loan.id):{}),id:edit?loan.id:crypto.randomUUID(),type:fields.type,lender:fields.bank.trim()||'Unspecified Lender',rateType:fields.rateType,principal:fields.principal,annualRatePercent:fields.annualRatePercent,remainingTenureYears:fields.months/12};
    next.currentEmi=recast(next,0,fields.months).base.baseEmi;
    update({loans:edit?p.loans.map(l=>l.id===loan.id?next:l):[...p.loans,next]});
    choose(next.id);setMode('');
  }
  return <>
    <div className="rg-links">{loan && <button onClick={()=>begin(true)}>Edit bank and loan details</button>}<button onClick={()=>begin(false)}>+ Add a loan</button></div>
    {mode && <form className="fg-editor" onSubmit={save}>
      <h3>{mode==='edit'?'Update this loan':'Add a loan'}</h3>
      <Terms apply={change}/>
      <div className="rg-fields">
        <Institution value={fields.bank||''} set={bank=>change({bank})}/>
        <label className="rg-field">Loan type<select value={fields.type} onChange={e=>change({type:e.target.value})}>{['Home','Education','Personal','Car','Other'].map(t=><option key={t}>{t}</option>)}</select></label>
        <label className="rg-field">Interest type<select value={fields.rateType} onChange={e=>change({rateType:e.target.value})}><option>Floating</option><option>Fixed</option></select></label>
      </div>
      <div className="rg-fields">
        <Num label="Principal left (₹)" required min={1} step={0.01} value={fields.principal} onChange={principal=>change({principal})}/>
        <Num label="Annual rate (%)" required max={60} step={0.001} value={fields.annualRatePercent} onChange={annualRatePercent=>change({annualRatePercent})}/>
        <Num label="Months remaining" required min={1} max={600} value={fields.months} onChange={months=>change({months})}/>
      </div>
      <BankInfo name={fields.bank||''} home={fields.type==='Home'}/>
      <div className="rg-links"><button className="rg-primary">Save loan</button>{loan && <button type="button" onClick={()=>setMode('')}>Cancel</button>}</div>
    </form>}
    {!mode && loan && <BankInfo name={loan.lender||''} home={loan.type==='Home'}/>}
  </>;
}

export function LowerEmi({loan,a,extra,track,saved}) {
  const months=Math.round(loan.remainingTenureYears*12);
  const [term,setTerm]=useState(months);
  const [amount,set]=useState(0);
  const [target,setTarget]=useState('');
  const needed=requiredPrincipal(loan,target,+term||months);
  const c=recast(loan,+amount,+term||months);
  const id='recast-'+loan.id;
  const rows=paymentSeries(loan,extra,c.amount,+term||months);
  return <section className="fg-block">
    <div className="rg-kicker">Choose a repayment strategy</div><h2>How can I lower my EMI?</h2>
    <p>Try a payment today and ask the bank to recalculate the EMI, or change the term. Paying extra each month instead keeps the regular EMI and usually finishes the loan sooner.</p>
    <div className="fg-grid">
      <div><Num label="Principal paid today (₹)" value={amount} onChange={set} max={loan.principal}/>
        <input aria-label="Adjust principal paid today" type="range" max={loan.principal} step={Math.max(1,Math.round(loan.principal/500))} value={+amount} onChange={e=>set(+e.target.value)}/>
        <Num label="New remaining term in months" value={term} min={1} max={600} onChange={setTerm}/>
        <div className="rg-choices"><button onClick={()=>setTerm(months)}>Original term</button><button onClick={()=>setTerm(Math.min(600,months+12))}>Extend by a year</button><button onClick={()=>{setTerm(months);set(Math.round(loan.principal/10));}}>Pay 10% today</button></div>
        <Num label="What EMI would fit your budget? (₹)" value={target} onChange={setTarget}/>
        {target!=='' && term>0 && <p>{needed>0 ? <>At this term, about <b>{rs(needed)}</b> paid today would bring the EMI to {rs(target)}. <button onClick={()=>set(needed)}>Use this amount →</button></> : 'The chosen term already meets this target without a payment today.'}</p>}
        {amount>0 && (a.cashUnknown || amount>Math.max(0,a.savingsCash-3*a.essential)) && <p className="rg-warning">This could use your emergency reserve or exceed your known cash.</p>}
      </div>
      <div className="fg-callout"><h3>{rs(c.revised.baseEmi)} revised EMI</h3>
        <p>{rs(Math.abs(c.reduction))} {c.reduction>=0?'less':'more'} each month. {rs(Math.abs(c.interestChange))} {c.interestChange>0?'more':'less'} interest over the full term.</p>
        <small>Assumes the same rate and no fees. A new term or lower EMI requires lender approval.</small>
        <button disabled={!term||term%1!==0||!c.reduction} onClick={()=>track({id,title:'Request a revised EMI · '+loan.lender,detail:'Ask for a schedule with '+rs(c.amount)+' toward principal and '+term+' months left. Confirm fees and total interest in writing.',impact:rs(c.revised.baseEmi)+' estimated EMI'})}>{saved(id)?'Update saved request':'Track this request'} →</button>
      </div>
    </div>
    <h3>Principal left over time</h3>
    <small>Extra includes {rs(extra)} each month. Revised uses the payment today and the new term. These are separate scenarios.</small>
    <Curve rows={rows} series={['Current','Extra','Revised']}/>
  </section>;
}

export function Cards({p,update,a,track,saved}) {
  const [index,select]=useState(0);
  const cards=accounts(p);
  const c=cards[index]||cards[0];
  const change=patch=>{
    const next={...c,...patch};
    if(index===0) update({creditCard:next});
    else update({additionalCards:cards.slice(1).map((x,i)=>i+1===index?next:x)});
  };
  const balance=c.revolvingBalance;
  const minimum=+c.minimum||0;
  const pay=Math.min(Math.ceil(balance*(1+c.monthlyRatePercent/100)),c.payment??Math.min(balance,Math.max(minimum,Math.min(a.available,5000))));
  const result=payoff(c,pay);
  const total=cardTotals(p);
  const budget=Math.max(0,a.available-total.minimum+Math.min(balance,minimum));
  const id='pay-card-'+(c.id||'primary');
  return <>
    <div className="rg-choices">{cards.map((x,i)=><button key={i} aria-pressed={index===i} onClick={()=>select(i)}>{i+1}. {x.product||x.issuer||'Card'}</button>)}
      <button onClick={()=>{update({additionalCards:[...cards.slice(1),{id:crypto.randomUUID(),issuer:'',monthlySpend:0,revolvingBalance:0,monthlyRatePercent:3.5}]});select(cards.length);}}>+ Add card</button>
    </div>
    <div className="fg-grid" key={index}>
      <div><h3>Statement details</h3>
        <Terms card apply={({bank,...fields})=>change({...fields,...(bank?{issuer:bank}:{}),...(fields.monthlyRatePercent!=null?{rateEntered:true}:{})})}/>
        <div className="rg-fields"><Institution card value={c.issuer==='My Credit Card'?'':c.issuer} set={issuer=>change({issuer})}/>
        <label className="rg-field">Card name<input value={c.product||''} maxLength={48} placeholder="No card number" onChange={e=>change({product:e.target.value})}/></label></div>
        <div className="rg-fields">{[['revolvingBalance','Carried balance (₹)'],['monthlySpend','New purchases per month (₹)'],['minimum','Minimum due (₹)'],['monthlyRatePercent','Monthly rate (%)'],['limit','Credit limit (₹)'],['annualFee','Annual fee (₹)']].map(([k,label])=><Num key={k} label={label} step={.01} max={k==='monthlyRatePercent'?10:1e9} value={c[k]} onChange={n=>change({[k]:n===''?0:n,...(k==='monthlyRatePercent'?{rateEntered:true}:{})})}/>)}</div>
        <small>Figures save automatically. Check the assumed rate against your statement. Count purchases only once. Fees are shown separately.</small>
        {index>0 && <button onClick={()=>{update({additionalCards:cards.slice(1).filter((_,i)=>i+1!==index)});select(0);}}>Remove this card</button>}
      </div>
      <div><BankInfo card name={c.issuer||''}/>
        <Stats pairs={[[ 'Monthly interest estimate',rs(balance*c.monthlyRatePercent/100)],['Carried balance / limit',c.limit?(balance/c.limit*100).toFixed(1)+'%':'Add limit'],['Fee per month',rs((c.annualFee||0)/12)]]}/>
        <small>Ask whether your annual fee can be waived based on spending you already planned. Avoid extra spending just for rewards.</small>
      </div>
    </div>
    <section className="fg-block"><h2>When could you pay it off?</h2>
      {balance>0 ? <>
        <Num label="Fixed monthly payment (₹)" value={pay} onChange={n=>change({payment:+n})} max={balance*1.1}/>
        <input type="range" aria-label="Adjust card payment" min={0} max={Math.ceil(balance*(1+c.monthlyRatePercent/100))} value={pay} onChange={e=>change({payment:+e.target.value})}/>
        {pay<minimum && <p className="rg-warning">Below the statement minimum. Check the due date and contact your issuer.</p>}
        {pay>budget && <p className="rg-warning">This exceeds the balance after other recorded minimum payments.</p>}
        {result.months===null?<p>At this payment the balance does not clear within 600 months. Try a higher amount.</p>:<>
          <Stats pairs={[[ 'Months to clear',result.months],['Estimated interest',rs(result.interest)],['Total payments',rs(balance+result.interest)]]}/>
          <Curve rows={result.rows} series={['Balance']}/>
          <button className="rg-primary" disabled={pay<minimum||pay>budget} onClick={()=>track({id,title:'Card payment · '+(c.product||c.issuer||'Card'),detail:'Check the statement minimum and due date. Plan '+rs(pay)+' per month with no new revolving purchases.',impact:result.months+' months estimated'})}>{saved(id)?'Update card plan':'Save payment plan'} →</button>
        </>}
        <p>Estimate uses a constant monthly rate and payments at month end. It excludes taxes, fees and new purchases. Actual daily interest may differ.</p>
      </>:<p>No carried balance on this card. Check your next statement for the full amount due and payment date.</p>}
    </section>
  </>;
}

export function Investing({budget,years,rate,loan,a,p,go,track}) {
  const rows=Array.from({length:Math.floor(years)+1},(_,i)=>{
    const [cash,invest,prepay]=comparePaths(loan,budget,i,rate);
    return {month:i,Cash:cash.net,Invest:invest.net,Prepay:prepay.net};
  });
  const hold=p.cashUnknown||a.gap>0||a.cardRevolving>0||a.left<=0;
  const choices=hold||years<1?'Check accessible savings first.':'Compare the options below against your deadline.';
  return <section>
    <h3>Projected assets less the selected loan</h3>
    <Curve rows={rows} series={loan?['Cash','Invest','Prepay']:['Cash','Invest']} unit="Year"/>
    <div className="fg-callout">
      <div className="rg-kicker">{p.goal||'Your goal'} · {years} years</div>
      <h3>{choices}</h3>
      {hold && <p>Check cash reserves, card dues and household costs before committing to a deposit or market investment.</p>}
      <p>{years<5?'For a fixed deadline, compare savings accounts and deposits maturing before the money is needed. Check early withdrawal conditions.':years<15?'For a goal in five years or more, compare recurring deposits for monthly savings with certificates for a lump sum. Check access before maturity.':'For a long horizon, compare PPF with diversified mutual funds. PPF has withdrawal restrictions. Fund values can fall.'}</p>
      {years>=5 && <p>If your deadline is flexible, compare costs and risk for a diversified fund before starting a monthly SIP. A SIP schedules purchases and does not guarantee returns. <a href="https://investor.sebi.gov.in/riskometer.html" target="_blank" rel="noreferrer">Read SEBI’s Riskometer guide ↗</a></p>}
      <button disabled={!hold && (budget<=0||budget>a.available)} onClick={()=>hold?go(a.cardRevolving?'cards':'protection'):track({id:'investment-study',title:'Compare investments for '+(p.goal||'my goal'),detail:'Check tax, access and costs before committing '+rs(budget)+' each month over '+years+' years.',impact:rs(budget*12*years)+' contributions'})}>{hold?'Review commitments':'Save comparison to my actions'} →</button>
    </div>
  </section>;
}
