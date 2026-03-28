const WebSocket = require('ws');
const { GoogleGenAI, Modality } = require('@google/genai');
const { supabase } = require('../config/supabase');

const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function getFinancialContext(userId) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const start = new Date(year, month - 1, 1).toISOString();
  const end = new Date(year, month, 1).toISOString();

  const [{ data: transactions }, { data: budgets }, { data: profile }] = await Promise.all([
    supabase.from('transactions').select('*').eq('user_id', userId).gte('date', start).lt('date', end),
    supabase.from('budgets').select('*').eq('user_id', userId).eq('month', month).eq('year', year),
    supabase.from('profiles').select('*').eq('user_id', userId).single(),
  ]);

  const spending = {};
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const t of transactions || []) {
    if (t.type === 'expense') {
      spending[t.category] = (spending[t.category] || 0) + t.amount;
      totalExpenses += t.amount;
    } else {
      totalIncome += t.amount;
    }
  }

  const budgetLines = (budgets || []).map((b) => {
    const spent = spending[b.category] || 0;
    const remaining = b.limit - spent;
    return `  - ${b.category}: spent $${spent.toFixed(2)} of $${b.limit} budget ($${remaining.toFixed(2)} remaining)`;
  });

  const currency = profile?.currency || 'USD';
  const fixedTotal = (profile?.fixed_expenses || []).reduce((s, e) => s + e.amount, 0);
  const fixedLines = (profile?.fixed_expenses || []).map(e => `  - ${e.label} (${e.category}): ${currency} ${e.amount.toFixed(2)}`);

  return `
User's financial snapshot for ${now.toLocaleString('default', { month: 'long' })} ${year}:
- Monthly income: ${currency} ${(profile?.monthly_income || totalIncome).toFixed(2)}
- Monthly savings goal: ${currency} ${(profile?.savings_goal || 0).toFixed(2)}
- Total income logged this month: ${currency} ${totalIncome.toFixed(2)}
- Total expenses this month: ${currency} ${totalExpenses.toFixed(2)}
- Net savings so far: ${currency} ${(totalIncome - totalExpenses).toFixed(2)}
- Fixed monthly commitments (${currency} ${fixedTotal.toFixed(2)}/mo total):
${fixedLines.length ? fixedLines.join('\n') : '  None recorded.'}
- Budget breakdown:
${budgetLines.length ? budgetLines.join('\n') : '  No budgets set yet.'}
  `.trim();
}

function setupVoiceProxy(server) {
  const wss = new WebSocket.Server({ server, path: '/voice' });

  wss.on('connection', async (clientWs, req) => {
    const token = new URL(req.url, 'http://localhost').searchParams.get('token');
    let userId;
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) throw new Error('Unauthorized');
      userId = data.user.id;
    } catch {
      clientWs.close(1008, 'Unauthorized');
      return;
    }

    const financialContext = await getFinancialContext(userId);

    const systemInstruction = `
You are FinVoice, a friendly and concise personal finance advisor.
The user will ask whether they should buy something or ask about their spending.
Always use their real financial data below to give personalized, direct advice.
Keep responses under 3 sentences. Be encouraging but honest.

${financialContext}
    `.trim();

    let geminiSession;
    try {
      geminiSession = await genai.live.connect({
        model: 'gemini-2.0-flash-live-001',
        callbacks: {
          onopen: () => clientWs.send(JSON.stringify({ type: 'status', message: 'connected' })),
          onmessage: (msg) => {
            if (clientWs.readyState === WebSocket.OPEN)
              clientWs.send(JSON.stringify({ type: 'response', data: msg }));
          },
          onerror: (err) => {
            console.error('Gemini Live error:', err);
            clientWs.send(JSON.stringify({ type: 'error', message: 'Gemini error' }));
          },
          onclose: () => clientWs.close(),
        },
        config: {
          responseModalities: [Modality.AUDIO, Modality.TEXT],
          systemInstruction,
        },
      });
    } catch (err) {
      clientWs.send(JSON.stringify({ type: 'error', message: 'Failed to connect to Gemini' }));
      clientWs.close();
      return;
    }

    clientWs.on('message', async (data) => {
      try {
        const msg = JSON.parse(data);
        if (msg.type === 'audio') {
          await geminiSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'text') {
          await geminiSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text }] }],
          });
        }
      } catch (err) {
        console.error('Error forwarding to Gemini:', err);
      }
    });

    clientWs.on('close', () => geminiSession.close());
  });
}

module.exports = setupVoiceProxy;
