# FinanceGuru

<img src="public/financeguru.svg" width="64" alt="FinanceGuru logo">

**Earn the same. Keep more.**

FinanceGuru helps Indian households review their monthly cash flow, compare the cost of debt with saving or investing, and check a chosen plan against the next statement.

## Try it locally

Use Node.js 22.18 or newer and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Choose **Explore a sample report** for a temporary demo or **Start Profile** to enter your own figures. The guided review works without an API key.

Try entering “I earn 85k, spend 25k and have a 30 lakh home loan” followed by “SBI 8.5% for 15 years”.

## What you can do

- **Overview and opportunities** show take-home pay, spending, EMIs and the reserve for annual premiums. A bank CSV with `date,description,debit,credit` columns helps identify repeated charges.
- **Loans** shows how extra principal changes interest and the payoff date. Compare a lender’s written quote after fees and download a rate review request.
- **Grow money** compares cash, investing and prepayment over the same period and monthly budget. Government savings rates include a dated fallback.
- **Benefits and protection** screen for selected programmes and model an income loss, an emergency expense or a floating-rate increase.
- **Documents and tools** include loan and insurance text checks, lender information and a prepayment simulator. Scanned PDFs may require manually pasted text.
- **My actions** tracks plans and checks the next closing principal against a typed balance or a one-row CSV with a `closing_principal` column.

## Data and assumptions

The guided conversation and calculations run locally. Profiles, answers and actions persist in browser storage until reset. Avoid entering account numbers or other sensitive identifiers. See [chat and savings data](AI_CHAT.md) for details.

Interest projections assume a constant rate and extra payments applied to principal. A matching statement balance checks one payment. Future savings and investment returns remain estimates. Confirm current rates, fees and eligibility with the provider.

## Testing and production

```sh
npm test
npm run build
npm start
```

The Node server serves the built app and the savings rate endpoint on port 8787 by default. Keep local credentials in an untracked `.env` file.

FinanceGuru is an educational tool. It does not provide personalised investment advice.
