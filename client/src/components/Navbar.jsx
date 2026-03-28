import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <span className="navbar-brand">FinVoice</span>
        <div className="navbar-links">
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/transactions">Transactions</NavLink>
          <NavLink to="/budget">Budget</NavLink>
        </div>
        <div className="navbar-right">
          <NavLink to="/profile" className="navbar-profile-link">{user?.user_metadata?.name || user?.email}</NavLink>
          <button className="btn-ghost" onClick={handleLogout}>Logout</button>
        </div>
      </div>
    </nav>
  );
}
