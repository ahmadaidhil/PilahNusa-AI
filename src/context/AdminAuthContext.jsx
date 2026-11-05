import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AdminAuthContext = createContext(null);

export const AdminAuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => sessionStorage.getItem('pilahnusa_admin_token') || null);
  const [user, setUser] = useState(() => {
    const saved = sessionStorage.getItem('pilahnusa_admin_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (token) {
      sessionStorage.setItem('pilahnusa_admin_token', token);
    } else {
      sessionStorage.removeItem('pilahnusa_admin_token');
    }
  }, [token]);

  useEffect(() => {
    if (user) {
      sessionStorage.setItem('pilahnusa_admin_user', JSON.stringify(user));
    } else {
      sessionStorage.removeItem('pilahnusa_admin_user');
    }
  }, [user]);

  /**
   * Log in admin with username and password
   */
  const login = async (username, password) => {
    setIsLoading(true);
    try {
      const response = await axios.post('/api/admin/login', { username, password });
      const { token: receivedToken, user: receivedUser } = response.data;
      setToken(receivedToken);
      setUser(receivedUser);
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.error || 'Login gagal. Periksa koneksi ke server.';
      return { success: false, error: message };
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Logout admin
   */
  const logout = () => {
    setToken(null);
    setUser(null);
    sessionStorage.removeItem('pilahnusa_admin_token');
    sessionStorage.removeItem('pilahnusa_admin_user');
  };

  /**
   * Helper for authorized headers
   */
  const getAuthHeaders = () => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  return (
    <AdminAuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token),
        isLoading,
        login,
        logout,
        getAuthHeaders,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
};

