import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };
  const initials = profile?.name
    ? profile.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : (user?.email?.[0] || 'U').toUpperCase();

  return (
    <header className="navbar-glass">
      <div className="navbar-inner">
        <div className="navbar-left">
          <div className="navbar-logo">FV</div>
          <span className="navbar-brand">FinVoice</span>
        </div>

        <nav className="navbar-links">
          <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Dashboard</NavLink>
          <NavLink to="/transactions" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Transactions</NavLink>
          <NavLink to="/budget" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>Budget</NavLink>
        </nav>

        <div className="navbar-right">
          <div className="navbar-avatar" onClick={() => navigate('/profile')}>{initials}</div>
          <button className="navbar-logout" onClick={handleLogout}>Logout</button>
        </div>
      </div>
    </header>
  );
}
