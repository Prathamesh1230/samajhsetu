import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const NOTICE_PATH = path.join(ROOT_DIR, 'data', 'notice.json');

const app = express();
app.use(express.json({ limit: '64kb' }));

function readNotice() {
  return JSON.parse(fs.readFileSync(NOTICE_PATH, 'utf-8'));
}

function hasGeminiKey() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'samajhsetu' });
});

app.get('/api/status', (_req, res) => {
  const aiEnabled = hasGeminiKey();
  res.json({
    aiEnabled,
    aiMessage: aiEnabled
      ? 'AI enhancement: enabled'
      : 'AI enhancement: key not set'
  });
});

app.get('/api/notice', (_req, res) => {
  try {
    res.json(readNotice());
  } catch (err) {
    res.status(500).json({ error: 'Could not load notice data' });
  }
});

// Optional LLM enhancement: rephrases a verified deterministic reply naturally
// without altering any facts from notice.json. Never required for core flow.
app.post('/api/enhance', async (req, res) => {
  if (!hasGeminiKey()) {
    return res.json({
      enhanced: false,
      message: 'AI enhancement: key not set',
      text: req.body?.draftReply || ''
    });
  }

  const { draftReply, language = 'mr' } = req.body || {};
  if (!draftReply || typeof draftReply !== 'string') {
    return res.status(400).json({ enhanced: false, error: 'draftReply is required' });
  }

  const notice = readNotice();
  const langName = language === 'hi' ? 'simple spoken Hindi (Devanagari)' : 'simple spoken Marathi (Devanagari)';
  const prompt = [
    `Rewrite the following short assistant reply in warm, polite, ${langName} for an older adult.`,
    'STRICT RULES:',
    `- Only use these verified facts: Action = ${notice.facts.action.en}, Amount = ${notice.facts.amount.formatted}, Deadline = ${notice.facts.deadline.formatted.en}, Late Fee = ${notice.facts.lateFee.formatted}.`,
    '- Do NOT add any new numbers, dates, fees, or instructions.',
    '- Keep it concise (1-2 short sentences).',
    `Draft reply: "${draftReply}"`
  ].join('\n');

  try {
    const apiKey = process.env.GEMINI_API_KEY.trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 120 }
      })
    });

    if (!response.ok) {
      return res.json({
        enhanced: false,
        message: 'AI enhancement unavailable, using built-in reply',
        text: draftReply
      });
    }

    const data = await response.json();
    const candidate = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    res.json({
      enhanced: Boolean(candidate),
      text: candidate || draftReply
    });
  } catch (_err) {
    res.json({
      enhanced: false,
      message: 'AI enhancement unavailable, using built-in reply',
      text: draftReply
    });
  }
});

// Serve built React app in production / Docker
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`SamajhSetu running on http://localhost:${PORT} (AI enhancement: ${hasGeminiKey() ? 'enabled' : 'key not set'})`);
});
