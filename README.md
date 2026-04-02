# FinVoice AI

AI-powered personal finance tracker with a Gemini Live voice assistant. Track income & expenses, set budgets, visualize spending trends, and get real-time financial advice from FinVoice — an AI that knows your actual spending patterns and savings goals.

---

## Screenshots

### Dashboard
![Dashboard](screenshots/dashboard.png)

### Ask FinVoice (AI Voice Assistant)
![FinVoice](screenshots/finvoice.png)

### Transactions Calendar
![Transactions](screenshots/transactions.png)

### Budget Tracker
![Budget](screenshots/budget.png)

### Profile
![Profile](screenshots/profile.png)

---

## Features

- **AI Voice Assistant** — Talk to FinVoice powered by Gemini Live. It knows your daily spending rates, recurring vs one-time expenses, days remaining in the month, and savings goals. Gives category-specific advice, not generic answers.
- **Transaction Calendar** — Full month calendar view with colored category dots and daily totals. Click any day to filter transactions.
- **Search & Filter** — Search transactions by description, category, or amount. Filter by income/expense type.
- **Budget Tracking** — Set monthly limits per category with live progress bars. Edit budgets inline, copy last month's budgets with one click.
- **Spending Charts** — Donut chart for category breakdown, 6-month income vs expenses bar chart that persists independently of the selected month.
- **Projected Expenses** — Smart month-end projection: recurring categories (3+ transaction days) are extrapolated by daily rate, one-time expenses are counted as-is.
- **Profile & Fixed Expenses** — Set monthly income, savings goal, currency, and fixed recurring bills (Rent, Netflix, etc.) that feed into the AI context.
- **Profile Image** — Upload a profile photo that syncs instantly to the navbar.
- **Budget Carry-Forward** — Copy last month's budgets to the new month in one click.
- **Mobile Responsive** — Fixed bottom tab bar on mobile, responsive calendar and dashboard grids.
- **Voice Reconnection** — Automatic exponential backoff reconnect (up to 3 attempts) if the Gemini connection drops, with conversation messages preserved.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Recharts |
| Backend | Node.js, Express |
| Database & Auth | Supabase (PostgreSQL + Row Level Security) |
| AI Voice | Google Gemini Live API (`gemini-2.5-flash-native-audio-latest`) |
| Styling | CSS Variables, custom design system |

---

## Project Structure

```
FinVoice-AI/
├── client/                  # React frontend
│   └── src/
│       ├── components/      # Navbar, VoiceButton, charts
│       ├── context/         # AuthContext, FinanceContext
│       ├── pages/           # Dashboard, Transactions, Budget, Profile
│       ├── services/        # Axios API client
│       └── utils/           # Date helpers
├── server/                  # Express backend
│   ├── routes/              # transactions, budgets, profile, voiceProxy
│   ├── middleware/          # JWT auth
│   └── config/              # Supabase client
└── supabase/
    └── schema.sql           # Database schema
```

---

## Getting Started

### Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) project
- A [Google AI Studio](https://aistudio.google.com) API key with Gemini Live access

### 1. Clone the repo

```bash
git clone https://github.com/ArushiShah25/FinVoice-AI.git
cd FinVoice-AI
```

### 2. Set up the database

Run the contents of `supabase/schema.sql` in your Supabase SQL editor.

### 3. Configure the backend

```bash
cd server
cp .env.example .env
```

Fill in your `.env`:

```env
PORT=8080
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_KEY=your_service_role_key
JWT_SECRET=your_supabase_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
```

Install and run:

```bash
npm install
npm run dev
```

### 4. Configure the frontend

```bash
cd client
cp .env.example .env
```

Fill in your `.env`:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_anon_key
VITE_API_URL=http://localhost:8080
```

Install and run:

```bash
npm install
npm run dev
```

The app will be available at `http://localhost:5173`.

---

## How FinVoice Works

FinVoice connects to Gemini Live via a WebSocket proxy on the backend. When a session starts, the server builds a rich financial context including:

- Current month income, expenses, and net savings
- Per-category daily spending rates for recurring categories
- Projected month-end expenses (recurring extrapolated, one-time as-is)
- Remaining daily budget for the rest of the month
- 5-month historical averages per category
- Fixed monthly commitments from your profile

This context is injected as a system prompt so Gemini can give advice grounded in your actual numbers — not generic financial tips.

---

## Adding Screenshots

Create a `screenshots/` folder in the root and add:
- `dashboard.png`
- `finvoice.png`
- `transactions.png`
- `budget.png`
- `profile.png`
