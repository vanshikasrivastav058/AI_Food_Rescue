import React, { createContext, useContext, useState } from 'react';
import { api, setAuthToken } from '../api';
import type { AuthUser, Organisation } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  organisation: Organisation | null;
  setSession: (token: string, user: AuthUser, organisation: Organisation | null) => void;
  refreshSession: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [organisation, setOrganisation] = useState<Organisation | null>(null);

  const setSession = (token: string, nextUser: AuthUser, nextOrg: Organisation | null) => {
    setAuthToken(token);
    setUser(nextUser);
    setOrganisation(nextOrg);
  };

  const refreshSession = async () => {
    try {
      const data = await api.me();
      setUser(data.user);
      setOrganisation(data.organisation);
    } catch {
      setAuthToken(null);
      setUser(null);
      setOrganisation(null);
    }
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setOrganisation(null);
  };

  return (
    <AuthContext.Provider value={{ user, organisation, setSession, refreshSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
