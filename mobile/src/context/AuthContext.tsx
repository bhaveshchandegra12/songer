import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  api,
  clearStoredAuth,
  getStoredAuth,
  saveStoredAuth,
} from '../services/api';
import { User } from '../types/music';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    mobile: string;
    email: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await getStoredAuth();
        if (stored.token && stored.user && mounted) {
          setUser(stored.user);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (identifier: string, password: string) => {
    const res = await api.login({ identifier, password });
    await saveStoredAuth(res.token, res.user);
    setUser(res.user);
  };

  const register = async (payload: {
    name: string;
    mobile: string;
    email: string;
    password: string;
  }) => {
    const res = await api.register(payload);
    await saveStoredAuth(res.token, res.user);
    setUser(res.user);
  };

  const logout = async () => {
    await clearStoredAuth();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
