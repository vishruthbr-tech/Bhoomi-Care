import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function getDashboardPath(role) {
  if (role === 'farmer') return '/farmer/dashboard';
  if (role === 'lab') return '/lab/dashboard';
  if (role === 'admin') return '/admin/dashboard';
  return '/';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCurrentUser = useCallback(async () => {
    const token = localStorage.getItem('smart_soil_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me');
      setUser(res.data?.data?.user || null);
    } catch (_err) {
      localStorage.removeItem('smart_soil_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);

  async function login(identifier, password) {
    const res = await api.post('/auth/login', { identifier, password });
    const { token, user: loggedInUser } = res.data.data;
    localStorage.setItem('smart_soil_token', token);
    setUser(loggedInUser);
    return loggedInUser;
  }

  async function register(payload) {
    const res = await api.post('/auth/register', payload);
    const { token, user: registeredUser } = res.data.data;
    localStorage.setItem('smart_soil_token', token);
    setUser(registeredUser);
    return res.data;
  }

  async function submitLabApplication(formData) {
    const res = await api.post('/auth/lab-application', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const { token, user: appliedUser } = res.data.data;
    localStorage.setItem('smart_soil_token', token);
    setUser(appliedUser);
    return res.data;
  }

  async function logout() {
    try {
      if (localStorage.getItem('smart_soil_token')) {
        await api.post('/auth/logout');
      }
    } catch (_err) {
      // Clear local session even if server request fails
    } finally {
      localStorage.removeItem('smart_soil_token');
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        submitLabApplication,
        logout,
        refreshUser: loadCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

