export const SAMPLE_PROFILE = {
  householdName: 'Sharma Family (Delhi NCR, Demo)',
  takeHomeIncome: 150000,
  householdBills: 48000,
  diningSubscriptions: 10803,
  taxSlab: 0.3, // 30% (+ 4% cess = 31.2% effective marginal rate)
  taxSlabAuto: true,
  taxRegime: 'new', // 'new' | 'old'
  creditCard: {
    issuer: 'Aegis Bank Credit Card',
    monthlySpend: 12000,
    revolvingBalance: 80000,
    monthlyRatePercent: 3.5, // 42% APR + 18% GST on interest
  },
  assets: {
    savingsCash: 100000,
    savingsRatePercent: 2.5,
    fdAmount: 300000,
    fdRatePercent: 6.4,
    bondAmount: 0,
    bondRatePercent: 7.25,
  },
  loans: [
    {
      id: 'loan-home-1',
      type: 'Home',
      lender: 'Aegis Bank (Demo Private Bank)',
      rateType: 'Floating',
      sanctionYear: 2026,
      occupancy: 'self-occupied',
      principal: 5000000,
      annualRatePercent: 8.6,
      remainingTenureYears: 20,
    },
    {
      id: 'loan-edu-1',
      type: 'Education',
      lender: 'Bharat Trust NBFC (Demo)',
      rateType: 'Floating',
      sanctionYear: 2024,
      occupancy: 'self-occupied',
      principal: 800000,
      annualRatePercent: 10.5,
      remainingTenureYears: 7,
    },
  ],
  insurancePolicies: [
    {
      id: 'ins-health-1',
      type: 'Health',
      active: true,
      insurer: 'SurakshaCare General Insurance (Demo)',
      annualPremium: 28000,
      sumInsured: 1000000,
    },
    {
      id: 'ins-term-1',
      type: 'Term',
      active: true,
      insurer: 'JeevanShield Life Insurance (Demo)',
      annualPremium: 18000,
      sumInsured: 15000000,
    },
  ],
};

export const EMPTY_PROFILE = {
  householdName: 'My Family Profile',
  takeHomeIncome: 100000,
  householdBills: 35000,
  diningSubscriptions: 8000,
  taxSlab: 0.05,
  taxSlabAuto: true,
  taxRegime: 'new',
  creditCard: {
    issuer: 'My Credit Card',
    monthlySpend: 5000,
    revolvingBalance: 0,
    monthlyRatePercent: 3.5,
  },
  assets: {
    savingsCash: 50000,
    savingsRatePercent: 2.5,
    fdAmount: 0,
    fdRatePercent: 6.4,
    bondAmount: 0,
    bondRatePercent: 7.25,
  },
  loans: [],
  insurancePolicies: [
    {
      id: 'ins-health-1',
      type: 'Health',
      active: false,
      insurer: '',
      annualPremium: 0,
      sumInsured: 500000,
    },
    {
      id: 'ins-term-1',
      type: 'Term',
      active: false,
      insurer: '',
      annualPremium: 0,
      sumInsured: 10000000,
    },
  ],
};

export const SAMPLE_BANK_CSV = `date,description,debit,credit
2026-10-01,NEFT SALARY CREDIT - TECHCORP INDIA,,150000
2026-10-02,ECS HOME LOAN EMI - AEGIS BANK,43708,
2026-10-03,NACH EDUCATION LOAN EMI - BHARAT TRUST NBFC,13489,
2026-10-04,UPI SOCIETY MAINTENANCE & RENT SHARE,28000,
2026-10-05,BILLPAY BSES ELECTRICITY & IGL GAS,6500,
2026-10-06,UPI BIGBASKET GROCERIES,9800,
2026-10-07,BILLPAY AIRTEL FIBER & MOBILE,1700,
2026-10-08,UPI WATER & HOUSEHOLD HELP,2000,
2026-10-10,AUTOPAY CREDIT CARD BILL PAYMENT,12000,
2026-10-12,UPI SWIGGY ORDER,3200,
2026-10-15,UPI ZOMATO DINING,2900,
2026-10-18,SI NETFLIX & SPOTIFY SUBSCRIPTION,1149,
2026-10-21,UPI AMAZON PRIME & CAFE,3554,
2026-11-01,NEFT SALARY CREDIT - TECHCORP INDIA,,150000
2026-11-02,ECS HOME LOAN EMI - AEGIS BANK,43708,
2026-11-03,NACH EDUCATION LOAN EMI - BHARAT TRUST NBFC,13489,
2026-11-04,UPI SOCIETY MAINTENANCE & RENT SHARE,28000,
2026-11-05,BILLPAY BSES ELECTRICITY & IGL GAS,6500,
2026-11-06,UPI BIGBASKET GROCERIES,9800,
2026-11-07,BILLPAY AIRTEL FIBER & MOBILE,1700,
2026-11-08,UPI WATER & HOUSEHOLD HELP,2000,
2026-11-10,AUTOPAY CREDIT CARD BILL PAYMENT,12000,
2026-11-12,UPI SWIGGY ORDER,3200,
2026-11-15,UPI ZOMATO DINING,2900,
2026-11-18,SI NETFLIX & SPOTIFY SUBSCRIPTION,1149,
2026-11-21,UPI AMAZON PRIME & CAFE,3554,`;

/**
 * Local seeded directory, clearly marked as illustrative Demo/Seeded Regulatory Snapshots.
 * Used to classify Bank / NBFC / HFC and route complaints to RB-IOS 2026 vs. NHB GRIDS.
 */
export const LENDER_DIRECTORY = [
  {
    id: 'aegis-bank',
    name: 'Aegis Bank (Demo Private Bank)',
    aliases: ['aegis', 'aegis bank'],
    entityType: 'Private Bank',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Delay in reset communication & penal-charge tagging',
      complaintTrend: 'Moderate · Slightly rising on floating-rate spread queries',
      grievanceSla: '30 days internal lender resolution before Ombudsman',
      avgResolutionDays: 19,
      nodalEmail: 'nodal.grievance@aegisbank-demo.in',
      exampleOrderRef: 'Illustrative Enforcement Category: Fair Practices & KFS Disclosure',
      snapshotPeriod: 'Seeded Demo Dataset (FY26)',
    },
  },
  {
    id: 'bharat-trust-nbfc',
    name: 'Bharat Trust NBFC (Demo)',
    aliases: ['bharat trust', 'bharat trust nbfc'],
    entityType: 'NBFC',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Bundled fee disclosure & NOC release timelines',
      complaintTrend: 'Elevated · Frequent student-loan moratorium & interest-reset queries',
      grievanceSla: '30 days internal lender resolution before Ombudsman',
      avgResolutionDays: 24,
      nodalEmail: 'grievance@bharattrust-nbfc-demo.in',
      exampleOrderRef: 'Illustrative Enforcement Category: KFS Completeness & Recovery Conduct',
      snapshotPeriod: 'Seeded Demo Dataset (FY26)',
    },
  },
  {
    id: 'suraksha-hfc',
    name: 'Apex Griha Housing Finance (Demo HFC)',
    aliases: ['apex griha', 'suraksha hfc'],
    entityType: 'Housing Finance Company (HFC)',
    isHFC: true,
    regulator: 'NHB',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Prepayment statement delay & conversion fee ambiguity',
      complaintTrend: 'Low to Moderate · Primarily floating rate reset notices',
      grievanceSla: '30 days internal HFC resolution before NHB GRIDS',
      avgResolutionDays: 22,
      nodalEmail: 'complaints@apexgriha-hfc-demo.in',
      exampleOrderRef: 'Illustrative HFC Category: Routed via NHB GRIDS (excluded from RB-IOS)',
      snapshotPeriod: 'Seeded Demo Dataset (FY26)',
    },
  },
  {
    id: 'sbi',
    name: 'State Bank of India (SBI)',
    aliases: ['sbi', 'state bank', 'maxgain'],
    entityType: 'Public Sector Bank',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Operational TAT & documentation-release queries',
      complaintTrend: 'Stable · High volume relative to large retail base',
      grievanceSla: '30 days internal bank resolution before RB-IOS',
      avgResolutionDays: 16,
      nodalEmail: 'gm.customer@sbi.co.in (verify on official site)',
      exampleOrderRef: 'Public Sector Bank (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'hdfc-bank',
    name: 'HDFC Bank',
    aliases: ['hdfc bank', 'hdfc'],
    entityType: 'Private Bank',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Credit card charges & floating-rate repricing queries',
      complaintTrend: 'Moderate · Retail digital banking & card fee disputes',
      grievanceSla: '30 days internal bank resolution before RB-IOS',
      avgResolutionDays: 18,
      nodalEmail: 'grievance.redressal@hdfcbank.com (verify on official site)',
      exampleOrderRef: 'Private Bank (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'icici-bank',
    name: 'ICICI Bank',
    aliases: ['icici', 'icici bank'],
    entityType: 'Private Bank',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Loan statement fees & card interest reversal requests',
      complaintTrend: 'Moderate · EMI bounce & mandate cancellation queries',
      grievanceSla: '30 days internal bank resolution before RB-IOS',
      avgResolutionDays: 17,
      nodalEmail: 'headservicequality@icicibank.com (verify on official site)',
      exampleOrderRef: 'Private Bank (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'axis-bank',
    name: 'Axis Bank',
    aliases: ['axis', 'axis bank'],
    entityType: 'Private Bank',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Foreclosure letter TAT & fee waiver disputes',
      complaintTrend: 'Moderate · Credit card reward/charge disputes',
      grievanceSla: '30 days internal bank resolution before RB-IOS',
      avgResolutionDays: 18,
      nodalEmail: 'nodal.officer@axisbank.com (verify on official site)',
      exampleOrderRef: 'Private Bank (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'kotak-bank',
    name: 'Kotak Mahindra Bank',
    aliases: ['kotak', 'kotak mahindra'],
    entityType: 'Private Bank',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Rate reset intimation & account closure queries',
      complaintTrend: 'Low to Moderate · Digital onboarding & card billing',
      grievanceSla: '30 days internal bank resolution before RB-IOS',
      avgResolutionDays: 16,
      nodalEmail: 'nodal.officer@kotak.com (verify on official site)',
      exampleOrderRef: 'Private Bank (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'bajaj-finserv',
    name: 'Bajaj Finance (NBFC)',
    aliases: ['bajaj', 'bajaj finserv', 'bajaj finance'],
    entityType: 'NBFC',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: KFS transparency, add-on bundles & EMI mandate queries',
      complaintTrend: 'Elevated · High consumer-durable loan dispute share',
      grievanceSla: '30 days internal NBFC resolution before RB-IOS',
      avgResolutionDays: 23,
      nodalEmail: 'grievanceredressalteam@bajajfinserv.in (verify on official site)',
      exampleOrderRef: 'Deposit taking NBFC (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'hdfc-credila',
    name: 'Credila Financial Services (NBFC)',
    aliases: ['credila', 'hdfc credila'],
    entityType: 'NBFC',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Education loan rate-spread reset & moratorium interest',
      complaintTrend: 'Moderate · Primarily overseas education loan resets',
      grievanceSla: '30 days internal NBFC resolution before RB-IOS',
      avgResolutionDays: 21,
      nodalEmail: 'grievance@credila.com (verify on official site)',
      exampleOrderRef: 'Education focused NBFC (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'lic-hfl',
    name: 'LIC Housing Finance (HFC)',
    aliases: ['lic housing', 'lic hfl', 'lichfl'],
    entityType: 'Housing Finance Company (HFC)',
    isHFC: true,
    regulator: 'NHB',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Floating-rate conversion fees & tenure extension queries',
      complaintTrend: 'Moderate · Housing loan PLR vs. market rate gap queries',
      grievanceSla: '30 days internal HFC resolution before NHB GRIDS',
      avgResolutionDays: 25,
      nodalEmail: 'customerservice@lichousing.com (verify on official site)',
      exampleOrderRef: 'Housing Finance Company: Routed via NHB GRIDS (excluded from RB-IOS)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'pnb-housing',
    name: 'PNB Housing Finance (HFC)',
    aliases: ['pnb housing', 'pnbhfl'],
    entityType: 'Housing Finance Company (HFC)',
    isHFC: true,
    regulator: 'NHB',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Disbursement tranche fees & original deed handover',
      complaintTrend: 'Low to Moderate · Home loan switchover & reset inquiries',
      grievanceSla: '30 days internal HFC resolution before NHB GRIDS',
      avgResolutionDays: 23,
      nodalEmail: 'nodalofficer@pnbhousing.com (verify on official site)',
      exampleOrderRef: 'Housing Finance Company: Routed via NHB GRIDS (excluded from RB-IOS)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'pnb',
    name: 'Punjab National Bank (PNB)',
    aliases: ['pnb', 'punjab national'],
    entityType: 'Public Sector Bank',
    isHFC: false,
    regulator: 'RBI',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Branch service TAT & document retrieval queries',
      complaintTrend: 'Stable · PSU retail loan portfolio',
      grievanceSla: '30 days internal bank resolution before RB-IOS',
      avgResolutionDays: 19,
      nodalEmail: 'care@pnb.co.in (verify on official site)',
      exampleOrderRef: 'Public Sector Bank (Covered under RB-IOS, 2026)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
  {
    id: 'icici-home-finance',
    name: 'ICICI Home Finance (HFC)',
    aliases: ['icici home finance', 'icici hfc'],
    entityType: 'Housing Finance Company (HFC)',
    isHFC: true,
    regulator: 'NHB',
    demoSnapshot: {
      penaltyCategory: 'Demo Snapshot: Prepayment ledger & property document dispatch',
      complaintTrend: 'Low to Moderate · HFC escalation applies',
      grievanceSla: '30 days internal HFC resolution before NHB GRIDS',
      avgResolutionDays: 21,
      nodalEmail: 'nodalofficer@icicihfc.com (verify on official site)',
      exampleOrderRef: 'Housing Finance Company: Routed via NHB GRIDS (excluded from RB-IOS)',
      snapshotPeriod: 'Seeded Illustrative Card',
    },
  },
];

export const ESCALATION_PORTALS = {
  RBI: {
    schemeName: 'RBI Integrated Ombudsman Scheme (RB-IOS, 2026)',
    portalLabel: 'cms.rbi.org.in',
    portalUrl: 'https://cms.rbi.org.in',
    helpline: '14448 (Toll-Free)',
    waitDays: 30,
    filingWindowDays: 90,
    note: 'Applies to Scheduled Commercial Banks, RRBs, Co-op Banks, and covered NBFCs.',
  },
  NHB: {
    schemeName: 'NHB GRIDS (National Housing Bank)',
    portalLabel: 'grids.nhbonline.org.in',
    portalUrl: 'https://grids.nhbonline.org.in',
    helpline: '011-39187000',
    waitDays: 30,
    filingWindowDays: 90,
    note: 'Housing Finance Companies (HFCs) are excluded from RB-IOS. File directly on NHB GRIDS after 30 days of unresolved HFC grievance.',
  },
};

export const SAMPLE_DOCUMENTS = {
  loanPair: {
    label: 'Aegis Bank: Home Loan (2026 Floating)',
    loanType: 'Home',
    rateType: 'Floating',
    sanctionYear: 2026,
    kfsText: `KEY FACTS STATEMENT (KFS): PART 1 (SUMMARY)
Lender: Aegis Bank (Demo Private Bank)
Borrower: Rajesh & Priya Sharma (Individual, Non-Business Purpose)
Facility: Individual Floating-Rate Home Loan (Self-Occupied)
Sanction Date: 15 February 2026
Sanctioned Amount: Rs. 50,00,000
Interest Rate Type: Floating (EBLR linked) 8.60% p.a.
Tenure: 240 months (20 years)
Monthly EMI: Rs. 43,708
Processing / Administrative Fee: Rs. 0 (NIL under Festive Waiver)
Bundled Insurance: Optional (NOT required for loan sanction)
Foreclosure / Prepayment Penalty: NIL (0%)
Reset Clause: Rate reviewed quarterly; borrower may choose EMI or tenure option.`,
    agreementText: `SANCTION LETTER & MASTER LOAN AGREEMENT: ANNEXURE B
Lender: Aegis Bank (Demo Private Bank)
Sanction Date: 15 February 2026
Facility: Individual Floating-Rate Home Loan (Self-Occupied)
Loan Amount: Rs. 50,00,000 | Rate: 8.60% p.a. (Floating) | Tenure: 240 months

Clause 4.2 (Upfront Charges):
A non-refundable administrative & documentation fee of Rs. 18,000 plus applicable GST shall be debited prior to first disbursement.

Clause 7.5 (Loan Protection Cover):
[X] Pre-selected as Mandatory: Borrower agrees to purchase the bundled Group Loan Shield Protection Insurance single premium of Rs. 45,000, deducted directly from the disbursed loan principal.

Clause 11.3 (Prepayment / Foreclosure):
A 2% prepayment penalty for first 3 years shall be levied on any part-prepayment or foreclosure exceeding 10% of outstanding principal from own or refinanced funds.

Clause 14.1 (Interest Reset Adjustment):
Upon any upward revision in the benchmark rate, the monthly EMI will remain constant and residual tenure shall automatically extend silently up to retirement age unless objected to in writing within 15 days.`,
  },
  healthPolicy: {
    label: 'SurakshaCare Family Floater Health Policy (Demo)',
    insurer: 'SurakshaCare General Insurance (Demo)',
    policyText: `POLICY SCHEDULE & KEY TERMS: FAMILY FLOATER HEALTH SHIELD
Insurer: SurakshaCare General Insurance (Demo)
Sum Insured: Rs. 10,00,000 | Annual Premium: Rs. 28,000

Section 3.1: Pre-Existing Disease (PED) Waiting Period:
All pre-existing diseases and related complications shall be covered only after a continuous waiting period of 48 months from policy inception.

Section 5.4: Room Rent Sub-Limit & Proportionate Deduction:
Eligible hospital room rent is capped at 1% of Sum Insured per day (Rs. 10,000/day). If the insured occupies a room category exceeding this limit, a room-rent cap proportional deduction shall apply to associated doctor fees, surgeon charges, ICU, and diagnostic tests (excluding medicines/consumables).

Section 8.2: Free-Look Period:
Policyholder may cancel within 15 days of receipt of policy document (Note: check against updated IRDAI 30-day free-look standard!).

Section 9.1: Cashless Hospitalization SLA:
Pre-authorization approval is target-processed within 6 hours; final discharge bill authorization within 8 hours (verify against IRDAI 1-hour cashless pre-auth and 3-hour final discharge mandate).`,
  },
};

export const REGULATORY_UPDATES = [
  {
    id: 'rbi-prepay-2026',
    circularRef: 'RBI/2025-26/64',
    effectiveDate: 'Jan 1, 2026',
    category: 'Prepayment Protection',
    titleEn: 'Zero Prepayment / Foreclosure Penalty on Floating-Rate Individual Loans',
    titleHi: '2026 se Floating Loan jaldi chukane par koi penalty nahi (0% Charge)',
    summaryEn:
      'For floating-rate individual non-business loans sanctioned or renewed on/after Jan 1, 2026 (including dual/hybrid loans once in the floating phase), banks and NBFCs cannot charge prepayment penalties or lock-in fees.',
    summaryHi:
      'Agar aapka loan Jan 1, 2026 ko ya uske baad liya/renew hua hai aur floating rate par hai (individual, non business), toh bank ya NBFC prepayment ya foreclosure par 1% se 2% penalty nahi laga sakte. Hybrid loan me floating phase shuru hone par bhi zero charge hai.',
    matchType: 'floating_2026',
  },
  {
    id: 'rbi-kfs-2024',
    circularRef: 'RBI/2024-25/18',
    effectiveDate: 'Oct 1, 2024',
    category: 'Fee Transparency',
    titleEn: 'Mandatory Key Facts Statement (KFS): No Hidden Fees Allowed',
    titleHi: 'KFS ke bahar koi bhi chhupa hua fee ya charge legal nahi hai',
    summaryEn:
      'Every new retail and MSME term loan must ship with a standardized KFS listing total Annual Percentage Rate (APR), processing fees, and third-party charges. Fees omitted from the KFS cannot be charged by the lender later.',
    summaryHi:
      'Naye retail term loans me bank ko plain 1-page Key Facts Statement (KFS) dena zaroori hai. Agar koi Rs. 18,000 fee ya insurance charge KFS me nahi likha, toh bank use baad me Agreement me chhupa kar nahi kaat sakta.',
    matchType: 'has_loan',
  },
  {
    id: 'it-act-2025-regime',
    circularRef: 'Income-tax Act, 2025 (Sec 129)',
    effectiveDate: 'Apr 1, 2026',
    category: 'Tax Regime Trap',
    titleEn: 'New Tax Regime Blocks Self-Occupied Home & Education Loan Deductions',
    titleHi: 'New Tax Regime me Home Loan aur Education Loan tax chhoot nahi milti',
    summaryEn:
      'Under the New Tax Regime (Income-tax Act, 2025, effective Apr 1, 2026), self-occupied home loan interest and education loan interest deductions (Section 129, formerly Sec 80E) are unavailable. Ignore "6% effective rate after tax" sales pitches.',
    summaryHi:
      'New Tax Regime me self-occupied home loan ka interest aur education loan ka interest (Section 129, purana 80E) minus nahi hota! Isliye "tax ke baad loan 6% padega" wali sales baat New Regime me galat hai.',
    matchType: 'new_regime_tax_loan',
  },
  {
    id: 'rbi-ombudsman-2026',
    circularRef: 'RB-IOS, 2026 / NHB GRIDS',
    effectiveDate: '2026 Active Framework',
    category: 'Grievance Escalation',
    titleEn: '30-Day Wait + 90-Day Filing Window: Right Portal for Your Lender',
    titleHi: 'Bank/NBFC complaint kahan dalein: 30 din baad sahi sarkari portal',
    summaryEn:
      'Banks and NBFCs fall under the RBI Integrated Ombudsman Scheme (RB-IOS, 2026 at cms.rbi.org.in / helpline 14448). Housing Finance Companies (HFCs) are excluded from RB-IOS and must be escalated on NHB GRIDS (grids.nhbonline.org.in).',
    summaryHi:
      'Pehle lender ko written complaint bhejkar 30 din wait karein. Bank aur NBFC ke liye RBI Ombudsman (cms.rbi.org.in / 14448) aur HFC housing companies ke liye NHB GRIDS (grids.nhbonline.org.in) par 90 din ke andar file karein.',
    matchType: 'has_lender',
  },
  {
    id: 'corp-gst-fleet-2026',
    circularRef: 'RBI/CORP-GST/2026-09 (Demo)',
    effectiveDate: 'Mar 1, 2026',
    category: 'Commercial / GST',
    titleEn: 'Commercial Fleet Loan & Corporate GST Input-Credit Filing Circular',
    titleHi: 'Commercial Fleet Truck Loan aur Corporate GST Circular (Aapke liye nahi)',
    summaryEn:
      'Updated quarterly compliance mandates for corporate transport borrowers claiming GST Input Tax Credit on heavy commercial vehicle fleets above ₹50 lakh annual turnover. Not relevant to salaried retail households.',
    summaryHi:
      'Ye circular sirf corporate fleet / truck business loans aur GST Input Credit wale vyapariyon ke liye hai. Middle class family loans par iska koi asar nahi hai.',
    matchType: 'commercial_only',
  },
];

export const STEP_LINKS = [
  { id: 'step-profile', num: 1, short: 'Profile', label: 'My Financial Profile' },
  { id: 'step-cashflow', num: 2, short: 'Cashflow', label: 'Money Snapshot' },
  { id: 'step-rescue', num: 3, short: 'Rescue', label: 'Next-Rupee Rescue' },
  { id: 'step-lender', num: 4, short: 'Lender', label: 'Lender Watchdog' },
  { id: 'step-audit', num: 5, short: 'Audit', label: 'Fine-Print Auditor' },
  { id: 'step-prepay', num: 6, short: 'Prepay', label: 'Prepayment Simulator' },
  { id: 'step-updates', num: 7, short: 'Updates', label: 'Alerts & Actions' },
];
