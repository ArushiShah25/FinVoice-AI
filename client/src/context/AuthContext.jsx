import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async () => {
    try {
      const { data } = await api.get('/api/profile');
      setProfile(data);
      return data;
    } catch {
      setProfile(null);
      return null;
    }
  };

  // Auto-refresh token on 401
  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      res => res,
      async err => {
        if (err.response?.status === 401 && !err.config._retry) {
          err.config._retry = true;
          const refreshToken = localStorage.getItem('refreshToken');
          if (refreshToken) {
            try {
              const { data } = await api.post('/api/auth/refresh', { refresh_token: refreshToken });
              const newToken = data.session.access_token;
              localStorage.setItem('token', newToken);
              localStorage.setItem('refreshToken', data.session.refresh_token);
              api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
              err.config.headers['Authorization'] = `Bearer ${newToken}`;
              return api(err.config);
            } catch {
              localStorage.removeItem('token');
              localStorage.removeItem('refreshToken');
              localStorage.removeItem('user');
              window.location.href = '/login';
            }
          }
        }
        return Promise.reject(err);
      }
    );
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  useEffect(() => {
    const init = async () => {
      if (token) {
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        const stored = localStorage.getItem('user');
        if (stored) setUser(JSON.parse(stored));
        await fetchProfile();
      }
      setLoading(false);
    };
    init();
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/api/auth/login', { email, password });
    const accessToken = data.session.access_token;
    setToken(accessToken);
    setUser(data.user);
    localStorage.setItem('token', accessToken);
    localStorage.setItem('refreshToken', data.session.refresh_token);
    localStorage.setItem('user', JSON.stringify(data.user));
    api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
    await fetchProfile();
  };

  const register = async (name, email, password) => {
    await api.post('/api/auth/register', { name, email, password });
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    setProfile(null);
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    delete api.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ user, token, profile, setProfile, fetchProfile, login, register, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
