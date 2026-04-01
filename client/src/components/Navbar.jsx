import { NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };
  const initials = profile?.name
    ? profile.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : (user?.email?.[0] || 'U').toUpperCase();

  const avatarKey = user?.id ? `avatar_${user.id}` : null;
  const [avatar, setAvatar] = useState(() => avatarKey ? localStorage.getItem(avatarKey) : null);

  useEffect(() => {
    if (!avatarKey) return;
    setAvatar(localStorage.getItem(avatarKey));
    const onStorage = (e) => {
      if (e.key === avatarKey) setAvatar(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [avatarKey]);

  // Also poll on focus so same-tab updates (Profile page) are picked up
  useEffect(() => {
    if (!avatarKey) return;
    const onFocus = () => setAvatar(localStorage.getItem(avatarKey));
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [avatarKey]);

  // Listen for custom event dispatched by Profile page on same tab
  useEffect(() => {
    if (!avatarKey) return;
    const onAvatarUpdate = () => setAvatar(localStorage.getItem(avatarKey));
    window.addEventListener('avatar-updated', onAvatarUpdate);
    return () => window.removeEventListener('avatar-updated', onAvatarUpdate);
  }, [avatarKey]);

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
          <div className="navbar-avatar" onClick={() => navigate('/profile')}>
            {avatar
              ? <img src={avatar} alt="avatar" className="navbar-avatar-img" />
              : initials}
          </div>
          <button className="navbar-logout" onClick={handleLogout}>Logout</button>
        </div>
      </div>
    </header>
  );
}
