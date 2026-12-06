import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  AuthUser,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<AuthUser>;
  register: (data: {
    full_name: string;
    email: string;
    mobile_number?: string;
    password: string;
    confirm_password: string;
    date_of_birth?: string;
    gender?: string;
    terms_accepted: boolean;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const res = await api.getCurrentUser();
      setUser(res.user);
    } catch {
      clearStoredToken();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string, rememberMe: boolean) => {
    const res = await api.loginUser({ email, password, remember_me: rememberMe });
    setStoredToken(res.access_token, rememberMe);
    setUser(res.user);
    return res.user;
  };

  const register = async (data: {
    full_name: string;
    email: string;
    mobile_number?: string;
    password: string;
    confirm_password: string;
    date_of_birth?: string;
    gender?: string;
    terms_accepted: boolean;
  }) => {
    const res = await api.registerUser(data);
    setStoredToken(res.access_token, false);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    await api.logoutUser();
    clearStoredToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
