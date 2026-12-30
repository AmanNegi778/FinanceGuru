# RupeeGuard

**Every clause. Every leak. One view.**

RupeeGuard is a privacy-first, client-side personal finance helper and fine-print shield built for Indian middle-class and upper-middle-class households. It helps families enter their finances in one guided flow, spot money leaks, audit loan agreements and health policies against public RBI/IRDAI rules, simulate prepayments, and generate ready-to-send bank emails.

---

## Key Features

1. **Guided Intake + Live Editable Snapshot (`src/components/GuidedChatIntake.jsx`, `src/components/ProfileSnapshotCard.jsx`)**
   - Split-screen **Guided AI Helper** + **Live Profile Snapshot Card** (plus an **Edit as form** mode in `src/components/ProfileForm.jsx`).
   - Deterministic Indian number & phrase parser (`src/utils/chatParser.js`, `src/utils/chatFlow.js`) supporting `k`, `L`, `lakh`, `lac`, `cr`, rates, tenures, and inline edits, paired with a free ready-to-use AI helper (`src/utils/aiHelper.js`) that generates a personalized action plan.
   - Auto-estimated marginal tax slab (`src/utils/taxEstimator.js`) with manual override and New vs. Old Regime toggle.
   - Optional bank statement `.csv` import (`date, description, debit, credit`) and `localStorage` persistence.

2. **Money Snapshot & Cashflow (`src/components/CashflowSection.jsx`)**
   - Live monthly KPIs (`Monthly Take-Home`, `Total Bills & EMIs`, `Monthly Surplus`, `Active Debt vs. Cash`).
   - Recharts bar and donut visualizations plus a unified Loans & Credit Cards tracker.

3. **Next-Rupee Rescue (`src/components/NextRupeeRescue.jsx`)**
   - Compares post-tax asset yields (`Savings`, `FD`, `Bonds`) against debt costs (including `42% APR + 18% GST` credit card interest).
   - Evaluates Home Loan Overdraft ("Bank Twin") savings and Income-tax Act, 2025 (Section 129) regime rules.
   - Ranked `#1` to `#4` surplus allocation plan with expandable step-by-step math.

4. **Lender Watchdog (`src/components/LenderWatchdog.jsx`)**
   - Classifies lenders (`Public Sector Bank`, `Private Bank`, `NBFC`, `Housing Finance Company`) and routes grievances to **RB-IOS, 2026** (`cms.rbi.org.in` / `14448`) or **NHB GRIDS** (`grids.nhbonline.org.in` for HFCs), with a 30-day / 90-day timeline tracker.

5. **Fine-Print Trap Auditor (`src/components/DocumentAuditor.jsx`)**
   - Side-by-side **Key Facts Statement (KFS)** vs. **Sanction Letter / Agreement** diff checking undisclosed fees (`RBI/2024-25/18`), forced bundled insurance, prepayment penalties (`RBI/2025-26/64`), and silent tenure creep.
   - **Health Insurance Policy** check for PED waiting period (`> 36 months`), room-rent proportionate deductions, 30-day free-look window, and cashless SLA norms.

6. **Prepayment Leverage Simulator (`src/components/PrepaymentSimulator.jsx`)**
   - Interactive sliders for extra monthly principal and annual lump-sum prepayments comparing **"Reduce Tenure"** vs. **"Reduce EMI"** with live Recharts area curves.

7. **Profile-Filtered Alerts & Ready Bank Emails (`src/components/UpdatesAndActions.jsx`)**
   - Filters regulatory updates to your exact profile, includes a browser Web Speech **"Listen (Audio)"** summary, and generates 1-click copyable bank emails and downloadable `.txt` summaries.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4
- **Charts & Icons:** Recharts, Lucide React
- **Architecture:** 100% client-side deterministic math (`src/utils/financeEngine.js`, `src/utils/financeMath.js`) with offline Demo Mode (`src/data/mockData.js`)

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

---

## Disclaimer

Educational arithmetic & public-rule literacy tool only — not SEBI-registered investment advice.
