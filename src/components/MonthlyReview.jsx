import React, { useEffect, useState } from 'react';
import { monthlyReview, published, rateSource, quarter } from '../utils/aiHelper';
import { formatINR } from '../utils/financeEngine';

export default function MonthlyReview({ profile, compare }) {
  const [rates, setRates] = useState(published);
  const review = monthlyReview(profile);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/savings-rates', { signal: controller.signal })
      .then(r => r.json()).then(data => {
        if (data.quarter === quarter() && ['td','rd','ppf','nsc'].every(k => Number.isFinite(data[k]))) setRates(data);
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  const current = rates.quarter === quarter();
  return (
    <article className="mt-4 w-full rounded-xl bg-[#f5f4ed] p-5 text-sm leading-relaxed text-[#172e27] sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Monthly review</h2>
        <span className="text-xs">{profile.goal}</span>
      </div>
      <dl className="my-4 border-y border-black/15 py-3 tabular-nums">
        {review.rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2 py-0.5">
            <dt>{label}</dt><dd>{formatINR(value)}</dd>
          </div>
        ))}
        <div className="mt-3 flex justify-between gap-2 border-t border-black/15 pt-3 font-semibold">
          <dt>{review.left < 0 ? 'Shortfall' : 'Left this month'}</dt>
          <dd className={review.left < 0 ? 'text-red-800' : 'text-emerald-800'}>{formatINR(Math.abs(review.left))}</dd>
        </div>
      </dl>
      <p className="text-xs text-[#526159]">Before card repayments. {review.premium > 0 && 'Includes a reserve for annual premiums. Exclude those premiums from your bills.'}</p>
      <h3 className="mt-4 font-semibold">What to check</h3>
      <p>{review.spending}</p>
      <h3 className="mt-4 font-semibold">First step</h3>
      <p>{review.action}</p>
      <details key={String(compare)} open={compare} className="mt-5 border-t border-black/15 pt-3">
        <summary className="cursor-pointer font-semibold">Compare government savings schemes</summary>
        <p className="mt-2 text-xs">Annual rates · {rates.quarter} {current ? '' : '· Historical only. Check the latest table before using these figures.'}</p>
        {review.schemes.map(([key, title, note]) => (
          <div key={key} className="mt-3">
            <div className="flex justify-between gap-3 font-medium"><span>{title}</span><span>{rates[key]}%</span></div>
            <p className="text-xs leading-relaxed text-[#47574f]">{note}</p>
          </div>
        ))}
        <p className="my-3 text-xs">Check eligibility, tax and withdrawal rules before committing money. These examples are for comparison only.</p>
        <a className="font-medium underline underline-offset-4" href={rateSource} target="_blank" rel="noreferrer">National Savings Institute rate table ↗</a>
      </details>
    </article>
  );
}
