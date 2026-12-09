import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiStatus, setAiStatus] = useState({ configured: true, provider: 'checking', message: '' });
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshHealth = useCallback(async () => {
    try {
      const { data } = await api.get('/health');
      if (data?.aiStatus) setAiStatus(data.aiStatus);
    } catch {
      setAiStatus({
        configured: false,
        provider: 'offline',
        message: 'Backend API is unreachable. Ensure the Express server is running on port 5000.',
      });
    }
  }, []);

  const refreshNotificationsCount = useCallback(async () => {
    if (!localStorage.getItem('lfd_token')) {
      setUnreadCount(0);
      return;
    }
    try {
      const { data } = await api.get('/notifications');
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore silent background check error
    }
  }, []);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('lfd_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      refreshNotificationsCount();
    } catch {
      localStorage.removeItem('lfd_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshNotificationsCount]);

  useEffect(() => {
    refreshHealth();
    loadUser();
  }, [refreshHealth, loadUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('lfd_token', data.token);
    setUser(data.user);
    refreshNotificationsCount();
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('lfd_token', data.token);
    setUser(data.user);
    refreshNotificationsCount();
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('lfd_token');
    setUser(null);
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        aiStatus,
        unreadCount,
        setUnreadCount,
        refreshNotificationsCount,
        refreshHealth,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
