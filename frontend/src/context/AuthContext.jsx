// Keeps the logged-in user (and their favorite car ids) available everywhere.
import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [favIds, setFavIds] = useState([]);

  const loadFavs = async () => {
    try {
      const { data } = await api.get('/favorites');
      setFavIds(data.map((c) => c.id));
    } catch {
      setFavIds([]);
    }
  };

  // On page load: if a token is saved, ask the API who we are
  useEffect(() => {
    if (!localStorage.getItem('token')) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then((r) => { setUser(r.data.user); return loadFavs(); })
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const finishLogin = async (data) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
    await loadFavs();
    return data.user;
  };

  // Step 1 of login: password. Returns { user } when 2FA is off, or { twoFactor: {...} } when a code is needed
  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    if (data.twoFactorRequired) return { twoFactor: data };
    return { user: await finishLogin(data) };
  };

  // Step 2 of login (2FA): send the code (authenticator app or e-mail), receive the JWT
  const verifyOtp = async (pending_token, code) => {
    const { data } = await api.post('/auth/verify-otp', { pending_token, code });
    return finishLogin(data);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setFavIds([]);
  };

  const toggleFav = async (carId) => {
    if (favIds.includes(carId)) {
      await api.delete(`/favorites/${carId}`);
      setFavIds((f) => f.filter((i) => i !== carId));
    } else {
      await api.post(`/favorites/${carId}`);
      setFavIds((f) => [...f, carId]);
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, favIds, toggleFav, login, verifyOtp, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
