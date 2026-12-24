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
      // Verify session cookie was accepted by browser before marking authenticated
      const me = await api.me();
      if (!me?.authenticated || !me?.user) {
        setCsrfToken(null);
        setUser(null);
        return { success: false, error: 'Session could not be established. Please allow cookies and try again.' };
      }
      setUser(me.user);
      return { success: true, user: me.user };
    } catch (error) {
      setCsrfToken(null);
      setUser(null);
      if (error?.status !== 401) {
        console.error('Login failed:', error);
      }
      return {
        success: false,
        error: error?.status === 401 && error?.message?.includes('Missing session cookie')
          ? 'Session cookie was not accepted by the browser. Please check cookie settings and try again.'
          : error.message
      };
    }
  };

  const register = async (name, email, password) => {
    try {
      const response = await api.register(name, email, password);
      setCsrfToken(response.csrfToken);
      const me = await api.me();
      if (!me?.authenticated || !me?.user) {
        setCsrfToken(null);
        setUser(null);
        return { success: false, error: 'Session could not be established. Please allow cookies and try again.' };
      }
      setUser(me.user);
      return { success: true, user: me.user };
    } catch (error) {
      setCsrfToken(null);
      setUser(null);
      if (error?.status !== 401) {
        console.error('Registration failed:', error);
      }
      return {
        success: false,
        error: error?.status === 401 && error?.message?.includes('Missing session cookie')
          ? 'Account created, but session cookie was not accepted by the browser. Please check cookie settings and sign in.'
          : error.message
      };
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
