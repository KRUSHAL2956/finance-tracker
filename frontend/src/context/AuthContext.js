import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setCsrfToken } from '../services/api';

const AuthContext = createContext();

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from httpOnly cookie on mount
  useEffect(() => {
    // Clean up any legacy JWT stored in localStorage from prior versions
    try {
      localStorage.removeItem('token');
    } catch (_) {
      // ignore storage errors
    }

    const restoreSession = async () => {
      try {
        const res = await api.me();
        if (res?.authenticated && res?.user) {
          setCsrfToken(res.csrfToken);
          setUser(res.user);
        } else {
          setCsrfToken(null);
          setUser(null);
        }
      } catch (error) {
        setCsrfToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    restoreSession();
  }, []);

  const login = async (email, password) => {
    try {
      const response = await api.login(email, password);
      setCsrfToken(response.csrfToken);
      // Fetch full user profile/preferences/categories after session cookie is set
      try {
        const me = await api.me();
        setUser(me?.user || response.user);
      } catch (_) {
        setUser(response.user);
      }
      return { success: true, user: response.user };
    } catch (error) {
      console.error('Login failed:', error);
      return { success: false, error: error.message };
    }
  };

  const register = async (name, email, password) => {
    try {
      const response = await api.register(name, email, password);
      setCsrfToken(response.csrfToken);
      try {
        const me = await api.me();
        setUser(me?.user || response.user);
      } catch (_) {
        setUser(response.user);
      }
      return { success: true, user: response.user };
    } catch (error) {
      console.error('Registration failed:', error);
      return { success: false, error: error.message };
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch (error) {
      console.warn('Logout request failed:', error);
    } finally {
      setCsrfToken(null);
      setUser(null);
    }
  };

  const updateProfile = async (data) => {
    try {
      const updated = await api.updateProfile(data);
      setUser(updated);
      return { success: true };
    } catch (error) {
      console.error('Profile update failed:', error);
      return { success: false, error: error.message };
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
