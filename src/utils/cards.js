export function accounts(p) {
  return [p?.creditCard || {}, ...(p?.additionalCards || [])];
}

export function cardTotals(p) {
  const cards = accounts(p);
  const sum = fn => cards.reduce((total,c)=>total+fn(c),0);
  const balance = c=>Math.max(0,Number(c.revolvingBalance)||0);
  const rate = c=>Math.max(0,Number(c.monthlyRatePercent ?? 3.5)||0);
  const revolvingBalance = sum(balance);
  const monthlyRatePercent = revolvingBalance ? sum(c=>balance(c)*rate(c))/revolvingBalance : rate(cards[0]);
  return {
    issuer: cards.length>1 ? 'All cards' : cards[0].issuer,
    monthlySpend:sum(c=>Math.max(0,Number(c.monthlySpend)||0)), revolvingBalance,
    monthlyRatePercent:Number(monthlyRatePercent.toFixed(4)),
    minimum:sum(c=>Math.min(balance(c),Number(c.minimum)||0)),
  };
}
