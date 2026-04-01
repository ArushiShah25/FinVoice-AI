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
  const daysInMonth = new Date(year, month, 0).getDate();
  const dayOfMonth = now.getDate();
  const daysRemaining = daysInMonth - dayOfMonth;

  // Classify categories: recurring (3+ unique days) vs one-time
  const expenseTx = currentTx.filter(t => t.type === 'expense');
  const uniqueDaysByCategory = {};
  for (const t of expenseTx) {
    const day = t.date.slice(8, 10);
    if (!uniqueDaysByCategory[t.category]) uniqueDaysByCategory[t.category] = new Set();
    uniqueDaysByCategory[t.category].add(day);
  }

  // Per-category breakdown with daily rates and projections
  const categoryDetails = [];
  let projectedExpenses = 0;
  for (const [cat, spent] of Object.entries(curByCategory)) {
    const uniqueDays = uniqueDaysByCategory[cat]?.size || 0;
    const isRecurring = uniqueDays >= 3;
    if (isRecurring) {
      const dailyRate = spent / dayOfMonth;
      const projectedMonthEnd = spent + (dailyRate * daysRemaining);
      projectedExpenses += projectedMonthEnd;
      const histAvgDaily = (avgByCategory[cat] || 0) / daysInMonth;
      categoryDetails.push(
        `  - ${cat} [RECURRING]: spent ${fmt(spent)} in ${dayOfMonth} days | daily avg ${fmt(dailyRate)}/day | ` +
        `projected month-end ${fmt(projectedMonthEnd)} | hist daily avg ${fmt(histAvgDaily)}/day`
      );
    } else {
      projectedExpenses += spent;
      categoryDetails.push(
        `  - ${cat} [ONE-TIME]: ${fmt(spent)} total (not extrapolated)`
      );
    }
  }

  // Budget remaining for discretionary spending
  const monthlyIncome = profile?.monthly_income || 0;
  const savingsGoal = profile?.savings_goal || 0;
  const totalSpendable = monthlyIncome - savingsGoal;
  const remainingBudget = totalSpendable - projectedExpenses;
  const dailyBudgetRemaining = daysRemaining > 0 ? remainingBudget / daysRemaining : 0;

  const monthName = now.toLocaleString('en-US', { month: 'long' });

  return `
FINANCIAL PROFILE — ${monthName} ${year}
Income: ${fmt(monthlyIncome)}/mo | Savings goal: ${fmt(savingsGoal)}/mo | Total spendable budget: ${fmt(totalSpendable)}/mo

THIS MONTH: Day ${dayOfMonth} of ${daysInMonth} (${daysRemaining} days remaining)
- Income logged: ${fmt(curIncome)}
- Expenses logged so far: ${fmt(curExpenses)}
- Projected month-end expenses: ${fmt(projectedExpenses)}
- Budget remaining after projection: ${fmt(remainingBudget)} (${fmt(dailyBudgetRemaining)}/day for ${daysRemaining} days)
- On track to save: ${fmt(monthlyIncome - projectedExpenses)} vs goal of ${fmt(savingsGoal)}

CATEGORY BREAKDOWN (recurring = extrapolated by daily rate, one-time = counted once):
${categoryDetails.length ? categoryDetails.join('\n') : '  No expenses yet'}

HOW TO ANSWER SPENDING QUESTIONS — MANDATORY LOGIC:
When someone asks "should I spend $X on [category today]?", you MUST do ALL of these steps:

STEP 1 — Category daily rate:
  Look up [category] in CATEGORY BREAKDOWN above. Find its daily avg (e.g. "daily avg $10.00/day").
  Compare $X to that daily rate. Is $X higher or lower? By how much?

STEP 2 — Category projection impact:
  If [category] is RECURRING: new projected [category] spend = current spent + ($X + daily_rate × daysRemaining).
  If [category] is ONE-TIME: new projected [category] spend = current spent + $X.
  Tell the user what this means for [category] specifically.

STEP 3 — Month sustainability:
  The user has ${daysRemaining} days left. If this is a recurring category, can they afford to spend at this rate EVERY day for ${daysRemaining} more days?
  Calculate: if they spend $X today in [category], their implied new daily rate for that category = (current_spent + $X) / dayOfMonth.
  Then project: new_daily_rate × daysRemaining = what they'll spend in [category] for the rest of the month.

STEP 4 — Overall budget check:
  Only AFTER the category analysis, confirm whether the total projected expenses still fit within ${fmt(totalSpendable)}.

EXAMPLE (Food, daily avg $10/day, ${daysRemaining} days left):
  User asks: "Should I spend $30 on food today?"
  → Their food daily avg is $10/day. $30 is 3× their usual daily food spend.
  → New implied food daily rate = (food_spent_so_far + $30) / ${dayOfMonth}.
  → Projected food for rest of month at new rate = new_rate × ${daysRemaining}.
  → Tell them: "Your food avg is $10/day. Spending $30 today raises your implied daily food rate to $X. That projects to $Y on food this month vs your historical avg of $Z."

NEVER give only an overall budget answer. Always lead with the specific category's daily rate and sustainability.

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
