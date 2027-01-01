import { published, rateSource, quarter } from './src/utils/aiHelper.js';

// Each fiscal year's columns run April through March. Reject ambiguous tables.
export function readRates(html, current = quarter()) {
  const year = Number(current.slice(0, 4));
  const q = Number(current.at(-1));
  const fiscal = q === 1 ? year - 1 : year;
  for (const table of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
    const rows = Array.from(table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), row =>
      Array.from(row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi), cell =>
        cell[1].replace(/<[^>]*>|&nbsp;|&#160;/gi, ' ').replace(/\s+/g,' ').trim()));
    const years = rows.flat().filter(s => /^20\d\d\s*[-–]\s*20\d\d$/.test(s));
    const index = years.findIndex(s => s.replace(/\s/g,'') === fiscal + '-' + (fiscal + 1));
    if (index < 0) continue;
    const headers = rows.find(row => row.filter(s => /^april/i.test(s)).length === years.length);
    const column = index * 4 + (q + 2) % 4 + 1;
    if (!headers?.[column]?.toLowerCase().startsWith(['jan','apr','jul','oct'][q-1])) continue;
    const result = { quarter: current };
    for (const [key, name] of Object.entries({
      td: /^1 year time deposit$/i, rd: /^5 year recurring deposit$/i,
      ppf: /^public provident fund$/i, nsc: /^5 year national savings certificate$/i,
    })) {
      const row = rows.find(r => name.test(r[0]));
      const value = Number(row?.[column]?.replace('%',''));
      if (value > 0 && value < 25) result[key] = value;
    }
    if (Object.keys(result).length === 5) return result;
  }
  return null;
}

let pending;
let expires = 0;
export function latestRates() {
  if (!pending || Date.now() >= expires) {
    expires = Date.now() + 3600000;
    pending = fetch(rateSource, { signal: AbortSignal.timeout(6500) })
      .then(async response => response.ok ? readRates(await response.text()) : null)
      .then(data => data || published).catch(() => published);
  }
  return pending;
}
