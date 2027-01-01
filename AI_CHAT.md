# Budget conversation

Start Profile opens a local, rule-based conversation. It accepts introductory messages, monthly amounts, Indian number units and labelled edits. The profile and chat persist in browser storage. Reset profile clears the recorded entries. No API key is needed. The optional legacy server endpoint /api/chat is unused by this UI.

The review reserves one twelfth of active annual premiums. Leave premiums and EMIs out of bills. The balance is before revolving card repayments. Spending reductions and the three-month reserve are examples. A combined spending figure is used in full for the reserve until the user supplies a breakdown.

Run npm run dev, or npm run build followed by npm start. GET /api/savings-rates reads only the public National Savings Institute table and caches results for an hour. The request contains no financial information. If the table is unavailable or its format changes, the browser shows the dated snapshot and flags it outside its quarter. The comparison covers four selected schemes. New products require manual review.

Run node --test to check conversation paths and rate handling.
