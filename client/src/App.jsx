import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { FinanceProvider } from './context/FinanceContext';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Budget from './pages/Budget';
import Onboarding from './pages/Onboarding';
import Profile from './pages/Profile';

function PrivateRoute({ children }) {
  const { user, profile } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!profile || !profile.onboarding_complete) return <Navigate to="/onboarding" replace />;
  return children;
}

function AppRoutes() {
  const { user, profile } = useAuth();
  const onboardingDone = profile?.onboarding_complete;

  return (
    <>
      {user && onboardingDone && <Navbar />}
      <Routes>
        <Route path="/login" element={!user ? <Login /> : <Navigate to="/" replace />} />
        <Route path="/register" element={!user ? <Register /> : <Navigate to="/" replace />} />
        <Route path="/onboarding" element={user ? <Onboarding /> : <Navigate to="/login" replace />} />
        <Route path="/" element={<PrivateRoute><FinanceProvider><Dashboard /></FinanceProvider></PrivateRoute>} />
        <Route path="/transactions" element={<PrivateRoute><FinanceProvider><Transactions /></FinanceProvider></PrivateRoute>} />
        <Route path="/budget" element={<PrivateRoute><FinanceProvider><Budget /></FinanceProvider></PrivateRoute>} />
        <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
