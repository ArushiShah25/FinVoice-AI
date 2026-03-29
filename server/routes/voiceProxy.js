const WebSocket = require('ws');
const { GoogleGenAI, Modality } = require('@google/genai');
const { supabase } = require('../config/supabase');

const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function getFinancialContext(userId) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  // Date range helpers
  const toDateStr = (y, m) => `${y}-${String(m).padStart(2, '0')}-01`;
  const addMonths = (y, m, n) => {
    let nm = m + n, ny = y;
    while (nm > 12) { nm -= 12; ny++; }
    while (nm < 1)  { nm += 12; ny--; }
    return { y: ny, m: nm };
  };

  const sixMonthsAgo = addMonths(year, month, -5);
  const nextMonthDate = addMonths(year, month, 1);

  // Fetch 6 months of transactions, current budgets, and profile in parallel
  const [{ data: allTx }, { data: budgets }, { data: profile }] = await Promise.all([
    supabase.from('transactions').select('*').eq('user_id', userId)
      .gte('date', toDateStr(sixMonthsAgo.y, sixMonthsAgo.m))
      .lt('date',  toDateStr(nextMonthDate.y, nextMonthDate.m))
      .order('date', { ascending: false }),
    supabase.from('budgets').select('*').eq('user_id', userId).eq('month', month).eq('year', year),
    supabase.from('profiles').select('*').eq('user_id', userId).single(),
  ]);

  const currency = profile?.currency || 'USD';
  const fmt = (n) => `${currency} ${Number(n).toFixed(2)}`;

  // Split into current month vs history
  const currentMonthStart = toDateStr(year, month);
  const nextMonthStart    = toDateStr(nextMonthDate.y, nextMonthDate.m);

  const currentTx  = (allTx || []).filter(t => t.date >= currentMonthStart && t.date < nextMonthStart);
  const historicTx = (allTx || []).filter(t => t.date < currentMonthStart);

  // Current month stats
  const curIncome   = currentTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const curExpenses = currentTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const curByCategory = {};
  for (const t of currentTx.filter(t => t.type === 'expense'))
    curByCategory[t.category] = (curByCategory[t.category] || 0) + Number(t.amount);

  // Historical monthly averages by category (past 5 months)
  const histMonths = {};
  for (const t of historicTx) {
    const key = t.date.slice(0, 7); // "YYYY-MM"
    if (!histMonths[key]) histMonths[key] = {};
    if (t.type === 'expense') histMonths[key][t.category] = (histMonths[key][t.category] || 0) + Number(t.amount);
  }
  const numHistMonths = Object.keys(histMonths).length || 1;
  const avgByCategory = {};
  for (const monthData of Object.values(histMonths))
    for (const [cat, amt] of Object.entries(monthData))
      avgByCategory[cat] = (avgByCategory[cat] || 0) + amt;
  for (const cat of Object.keys(avgByCategory))
    avgByCategory[cat] = avgByCategory[cat] / numHistMonths;

  // Recent individual transactions (last 10, non-fixed)
  const recentTx = (allTx || [])
    .filter(t => !t.description?.startsWith('[Fixed]'))
    .slice(0, 10)
    .map(t => `  - ${t.date.slice(0, 10)} | ${t.type === 'income' ? '+' : '-'}${fmt(t.amount)} | ${t.category}${t.description ? ` | "${t.description}"` : ''}`);

  // Budget status
  const budgetLines = (budgets || []).map(b => {
    const spent = curByCategory[b.category] || 0;
    const pct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
    const status = pct >= 100 ? 'OVER BUDGET' : pct >= 80 ? 'near limit' : 'on track';
    return `  - ${b.category}: ${fmt(spent)} of ${fmt(b.limit)} (${pct}% — ${status})`;
  });

  // Spending trend lines (current vs avg)
  const allCategories = new Set([...Object.keys(curByCategory), ...Object.keys(avgByCategory)]);
  const trendLines = [...allCategories].map(cat => {
    const cur = curByCategory[cat] || 0;
    const avg = avgByCategory[cat] || 0;
    const diff = cur - avg;
    const trend = avg === 0 ? 'new' : diff > 0 ? `↑ ${fmt(diff)} above avg` : `↓ ${fmt(Math.abs(diff))} below avg`;
    return `  - ${cat}: this month ${fmt(cur)} vs ${numHistMonths}-month avg ${fmt(avg)} (${trend})`;
  });

  const fixedLines = (profile?.fixed_expenses || []).map(e => `  - ${e.label} (${e.category}): ${fmt(e.amount)}/mo`);
  const monthName = now.toLocaleString('en-US', { month: 'long' });

  return `
FINANCIAL PROFILE — ${monthName} ${year}
Income: ${fmt(profile?.monthly_income || 0)}/mo | Savings goal: ${fmt(profile?.savings_goal || 0)}/mo | Spendable budget: ${fmt((profile?.monthly_income || 0) - (profile?.savings_goal || 0))}/mo

THIS MONTH SO FAR (${monthName}):
- Income logged: ${fmt(curIncome)}
- Expenses logged: ${fmt(curExpenses)}
- Net savings so far: ${fmt(curIncome - curExpenses)}
- Days into month: ~${now.getDate()} of 30 (${Math.round((now.getDate()/30)*100)}% through month)
- Projected month-end expenses (at current pace): ${fmt(curExpenses * (30 / now.getDate()))}

FIXED MONTHLY COMMITMENTS:
${fixedLines.length ? fixedLines.join('\n') : '  None recorded'}

BUDGET STATUS (${monthName}):
${budgetLines.length ? budgetLines.join('\n') : '  No budgets set'}

SPENDING TRENDS (this month vs ${numHistMonths}-month average):
${trendLines.length ? trendLines.join('\n') : '  Not enough history yet'}

RECENT TRANSACTIONS (last 10 non-fixed):
${recentTx.length ? recentTx.join('\n') : '  None'}
  `.trim();
}

function setupVoiceProxy(server) {
  const wss = new WebSocket.Server({ server, path: '/voice' });

  wss.on('connection', async (clientWs, req) => {
    // Decode JWT locally
    const token = new URL(req.url, 'http://localhost').searchParams.get('token');
    let userId;
    try {
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      if (!payload.sub) throw new Error('Unauthorized');
      userId = payload.sub;
    } catch {
      clientWs.close(1008, 'Unauthorized');
      return;
    }

    const financialContext = await getFinancialContext(userId);

    const systemInstruction = `You are FinVoice, a sharp and honest personal finance advisor.
You have access to the user's full financial data including spending history, trends, and projections.

Rules:
- Always base advice on their ACTUAL data — reference specific numbers from their spending history
- Use the projected month-end expenses and spending trends to predict future costs
- If a purchase would push them over budget or jeopardize their savings goal, say so clearly with the math
- If they are overspending in a category vs their average, call it out
- Keep responses under 4 sentences but make every sentence count
- Never give generic advice — always tie it to their real numbers

${financialContext}`;

    let geminiSession;
    try {
      geminiSession = await genai.live.connect({
        model: 'gemini-2.5-flash-native-audio-latest',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            console.log('[Gemini] Connected');
            clientWs.send(JSON.stringify({ type: 'status', message: 'connected' }));
          },
          onmessage: (msg) => {
            const content = msg.serverContent;
            if (!content) return;

            // Forward audio chunks
            if (content.modelTurn?.parts) {
              for (const part of content.modelTurn.parts) {
                if (part.inlineData?.data) {
                  clientWs.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
                }
              }
            }

            // Forward transcript (what the AI is saying as text)
            if (content.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ type: 'transcript', text: content.outputTranscription.text }));
            }

            // Signal turn complete
            if (content.turnComplete) {
              console.log('[Gemini] Turn complete');
              clientWs.send(JSON.stringify({ type: 'turn_complete' }));
            }
          },
          onerror: (err) => {
            console.error('[Gemini] Error:', err);
            if (clientWs.readyState === WebSocket.OPEN)
              clientWs.send(JSON.stringify({ type: 'error', message: err?.message || 'Gemini error' }));
          },
          onclose: (e) => {
            console.log('[Gemini] Closed — code:', e?.code, 'reason:', e?.reason);
            if (clientWs.readyState === WebSocket.OPEN) clientWs.close();
          },
        },
      });
    } catch (err) {
      console.error('[Gemini] Failed to connect:', err);
      clientWs.send(JSON.stringify({ type: 'error', message: 'Failed to connect to Gemini' }));
      clientWs.close();
      return;
    }

    clientWs.on('message', (data) => {
      try {
        const msg = JSON.parse(data);
        if (msg.type === 'audio') {
          geminiSession.sendRealtimeInput({ audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' } });
        } else if (msg.type === 'audioStreamEnd') {
          geminiSession.sendRealtimeInput({ audioStreamEnd: true });
        }
      } catch (err) {
        console.error('[Proxy] Error forwarding to Gemini:', err);
      }
    });

    clientWs.on('close', () => {
      try { geminiSession?.close(); } catch {}
    });
  });
}

module.exports = setupVoiceProxy;
