# FinanceGuru chat

Run `npm run setup:ai` once on the computer hosting FinanceGuru to install the local Qwen model, then refresh the app. The download is about 795 MB and is cached under node_modules/.cache/financeguru. Reinstalling dependencies with npm ci can clear this cache.

On localhost, the Local AI checkbox enables free conversational answers using Transformers.js on the CPU. The model uses the latest messages and selected budget figures, with no hosted generation service. Disable it to use guided replies. The web app does not call the optional legacy OpenAI endpoint. A hosted deployment should provide separate authentication before exposing model access.

Questions and hypothetical examples leave saved figures alone. Structured entries use the local parser. The financial report and prepayment illustrations use deterministic calculations. AI explanations can contain mistakes. Check the figures in your report and verify financial terms with the provider.

The profile and conversation persist in browser storage. Do not enter account numbers or passwords. Reset clears the stored entries. The savings rate endpoint queries public data without including your financial information.
