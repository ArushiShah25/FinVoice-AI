import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { parseDate, formatMonthShort, getMonthYear } from '../../utils/date';

export default function IncomeExpenseChart({ transactions, fixedMonthlyExpenses = 0 }) {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    months.push({ month: d.getMonth() + 1, year: d.getFullYear(), label: formatMonthShort(d) });
  }

  const data = months.map(({ month, year, label }) => {
    const filtered = transactions.filter((t) => {
      const { month: m, year: y } = getMonthYear(t.date);
      return m === month && y === year;
    });
    const txExpenses = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const isCurrentMonth = month === currentMonth && year === currentYear;
    return {
      name: label,
      Income: filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      Expenses: txExpenses + (isCurrentMonth ? fixedMonthlyExpenses : 0),
    };
  });

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} barCategoryGap="30%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
        <Tooltip formatter={(v) => `$${v.toFixed(2)}`} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px' }} />
        <Legend iconType="circle" iconSize={8} />
        <Bar dataKey="Income" fill="#22c55e" radius={[4, 4, 0, 0]} />
        <Bar dataKey="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
