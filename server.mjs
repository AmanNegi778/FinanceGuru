import { localChat } from './localChat.mjs';
import { latestRates } from './rates.mjs';
import { createServer } from 'node:http';
import { readFile, readFileSync, stat } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { promisify } from 'node:util';

const readFileAsync = promisify(readFile);
const statAsync = promisify(stat);
const projectRoot = process.cwd();
const webRoot = resolve(projectRoot, 'dist');

// Load a local .env file without adding a runtime dependency. Environment
// variables already set by the host always take precedence.
try {
  const envText = readFileSync(resolve(projectRoot, '.env'), 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2').replace(/\s+#.*$/, '');
    process.env[match[1]] = value;
  }
} catch {
  // A host can provide configuration through its environment instead.
}

const sendJson = (res, status, body) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(body));
};

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32_000) throw Object.assign(new Error('Request is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Request body must be valid JSON.'), { status: 400 });
  }
}

function cleanMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12) return null;
  const cleaned = [];
  for (const item of messages) {
    if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') return null;
    const content = item.content.trim().slice(0, 1500);
    if (content) cleaned.push({ role: item.role, content });
  }
  return cleaned.length ? cleaned : null;
}

async function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  const safePath = normalize(requested).replace(/^([.][.][/\\])+/, '').replace(/^[/\\]+/, '');
  const filePath = resolve(join(webRoot, safePath));
  if (!filePath.startsWith(`${webRoot}${process.platform === 'win32' ? '\\' : '/'}`) && filePath !== webRoot) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  try {
    const info = await statAsync(filePath);
    if (!info.isFile()) throw new Error('Not a file');
    const bytes = await readFileAsync(filePath);
    const mime = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.webp': 'image/webp',
      '.ico': 'image/x-icon',
    }[extname(filePath)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime, 'X-Content-Type-Options': 'nosniff' });
    res.end(bytes);
  } catch {
    if (req.method === 'GET' && !extname(pathname)) {
      try {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(await readFileAsync(join(webRoot, 'index.html')));
        return;
      } catch {
        // The production build has not been created yet.
      }
    }
    res.writeHead(404).end('Not found. Run npm run build first.');
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/api/local-chat') return localChat(req,res);
  if (url.pathname === '/api/savings-rates' && req.method === 'GET') {
    sendJson(res, 200, await latestRates());
    return;
  }
  if (url.pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { configured: Boolean(process.env.OPENAI_API_KEY) });
    return;
  }

  if (url.pathname === '/api/chat') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Use POST for chat messages.' });
      return;
    }
    if (!process.env.OPENAI_API_KEY) {
      sendJson(res, 503, { error: 'AI is not configured. Add OPENAI_API_KEY to .env and restart the app.' });
      return;
    }

    try {
      const body = await readJsonBody(req);
      const messages = cleanMessages(body.messages);
      if (!messages || !body.profile || typeof body.profile !== 'object' || Array.isArray(body.profile)) {
        sendJson(res, 400, { error: 'A profile and between 1 and 12 valid messages are required.' });
        return;
      }

      const model = process.env.OPENAI_MODEL || 'gpt-6-luna';
      const upstream = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          store: false,
          max_output_tokens: 500,
          instructions: [
            'You are FinanceGuru, a friendly conversational helper for an Indian personal finance education app.',
            'Answer naturally and use the recent conversation for context. You may answer general questions.',
            'When discussing the supplied profile, use its figures carefully and explain simple arithmetic. Never claim to change the saved profile; the app handles structured financial edits separately.',
            'Do not present personalized investment, tax, lending, or legal advice as authoritative. Give educational information, state uncertainty, and recommend a qualified professional for consequential decisions.',
            'Keep replies concise, clear, and conversational. Never invent profile values.',
          ].join(' '),
          input: [
            {
              role: 'user',
              content: `Current financial profile (user chose to share it for this AI chat):\n${JSON.stringify(body.profile).slice(0, 12000)}`,
            },
            ...messages,
          ],
        }),
        signal: AbortSignal.timeout(45_000),
      });

      const payload = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const detail = payload?.error?.message;
        console.error('OpenAI Responses API request failed:', upstream.status, detail || 'No error detail');
        sendJson(res, upstream.status === 429 ? 429 : 502, {
          error: upstream.status === 429
            ? 'The AI service is rate limited or out of API quota. Check your OpenAI API billing and try again.'
            : 'The AI service could not complete that reply. Please try again.',
        });
        return;
      }

      const rawOutputText = Array.isArray(payload.output)
        ? payload.output
            .filter((item) => item.type === 'message' && Array.isArray(item.content))
            .flatMap((item) => item.content)
            .filter((item) => item.type === 'output_text' && typeof item.text === 'string')
            .map((item) => item.text)
            .join('\n')
        : '';
      const reply = (typeof payload.output_text === 'string' ? payload.output_text : rawOutputText).trim();
      if (!reply) {
        sendJson(res, 502, { error: 'The AI service returned an empty reply. Please try again.' });
        return;
      }
      sendJson(res, 200, { reply });
    } catch (error) {
      console.error('AI chat request failed:', error.message);
      sendJson(res, error.status || 502, {
        error: error.status ? error.message : 'Could not reach the AI service. Check the server connection and try again.',
      });
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end('Method not allowed');
    return;
  }
  await serveStatic(req, res, url.pathname);
});

const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';
server.listen(port, host, () => {
  console.log(`FinanceGuru server listening on http://${host}:${port}`);
  console.log('Local chat runs without an API key.');
});
