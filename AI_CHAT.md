# OpenAI chat setup

The app keeps its existing local financial parser for structured profile edits. When the user enables **AI chat**, ordinary conversation in the completed profile chat goes through the server-side OpenAI Responses API. The browser never receives the API key.

## Run locally

1. Copy `.env.example` to `.env`.
2. Replace `your_api_key_here` with an OpenAI API key.
3. Run `npm run dev` and open the Vite URL shown in the terminal.
4. Turn on **AI chat** in the chat header. The toggle explains that chat messages and the financial profile are sent to OpenAI.

AI requests use `gpt-6-luna` by default. Set `OPENAI_MODEL` in `.env` to choose another model available to your API account. API usage is billed separately by OpenAI.

## Production

Run `npm run build`, then start the app with `npm start`. The Node server serves the built frontend and `/api/chat` from the same origin. Configure `OPENAI_API_KEY` and optionally `OPENAI_MODEL`, `PORT`, and `HOST` in the hosting environment. Keep `.env` private; it is excluded from Git.

The server stores no AI conversation history. It sends up to the last 12 chat turns and the current profile to OpenAI for each request, with `store: false` on the Responses API request. The app still saves its chat history and profile in browser local storage as before.
