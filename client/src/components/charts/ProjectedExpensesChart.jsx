import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts';

export default function ProjectedExpensesChart({ transactions, budgets }) {
  const today = new Date();
  const dayOfMonth = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const projectionFactor = daysInMonth / dayOfMonth;

  // Group expenses by category, tracking unique days
  const categoryData = {};
  for (const t of transactions.filter((t) => t.type === 'expense')) {
    const cat = t.category;
    if (!categoryData[cat]) categoryData[cat] = { total: 0, uniqueDays: new Set() };
    categoryData[cat].total += Number(t.amount);
    categoryData[cat].uniqueDays.add(t.date.slice(0, 10));
  }

  // Budget limits per category
  const budgetByCategory = {};
  for (const b of budgets || []) {
    budgetByCategory[b.category] = Number(b.limit);
  }

  // Build chart data — only extrapolate if spending spans 3+ different days
  const data = Object.entries(categoryData).map(([category, { total, uniqueDays }]) => {
    const isRecurring = uniqueDays.size >= 3;
    const projected = isRecurring
      ? parseFloat((total * projectionFactor).toFixed(2))
      : parseFloat(total.toFixed(2)); // one-time or committed — no extrapolation
    return {
      category,
      Actual: parseFloat(total.toFixed(2)),
      Projected: projected,
      _recurring: isRecurring,
    };
  });

  if (data.length === 0) return <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No expenses this month yet.</p>;

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const entry = data.find((d) => d.category === label);
    return (
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.75rem 1rem', fontSize: '0.85rem' }}>
        <p style={{ fontWeight: 600, marginBottom: '0.4rem' }}>{label}</p>
        {payload.map((p) => (
          <p key={p.name} style={{ color: p.fill, margin: '0.15rem 0' }}>
            {p.name}: ${p.value.toFixed(2)}
          </p>
        ))}
        {budgetByCategory[label] && (
          <p style={{ color: 'var(--muted)', margin: '0.15rem 0' }}>Budget: ${budgetByCategory[label].toFixed(2)}</p>
        )}
        <p style={{ color: 'var(--muted)', fontSize: '0.75rem', marginTop: '0.4rem' }}>
          {entry?._recurring ? '↗ Extrapolated from daily pace' : '• Fixed / one-time — no extrapolation'}
        </p>
      </div>
    );
  };

  return (
    <div>
      <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '1rem' }}>
        Day {dayOfMonth} of {daysInMonth} — recurring categories extrapolated, one-time expenses shown as-is
      </p>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} barCategoryGap="25%">
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="category" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
          <Tooltip content={<CustomTooltip />} />
          <Legend iconType="circle" iconSize={8} />
          <Bar dataKey="Actual" fill="#6366f1" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Projected" fill="#a5b4fc" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
