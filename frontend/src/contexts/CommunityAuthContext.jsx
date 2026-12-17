import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authService } from '../services/authService';
import { useAuth } from './AuthContext';

/**
 * CommunityAuthContext — cookie-based social auth for regular community members.
 * Coexists with the existing admin JWT `AuthContext` (used for /admin only).
 *
 * States:
 *   user === undefined  → still loading
 *   user === null       → not authenticated
 *   user === {...}      → authenticated
 */
const CommunityAuthContext = createContext(null);

export const CommunityAuthProvider = ({ children }) => {
  const [user, setUser] = useState(undefined);
  // Login Universal es la autoridad: la capa social se refresca cuando cambia.
  const { user: universalUser, logout: universalLogout } = useAuth();
  const universalKey = universalUser ? universalUser.id : universalUser;

  const refresh = useCallback(async () => {
    try {
      const data = await authService.me();
      setUser(data || null);
      return data;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    // CRITICAL: if we're returning from OAuth callback, skip the /me check —
    // AuthCallback will exchange the session_id and establish the session first.
    if (typeof window !== 'undefined' && window.location.hash?.includes('session_id=')) {
      return;
    }
    if (universalKey === null) return;
    refresh();
  }, [refresh, universalKey]);

  const setUserFromCallback = (u) => setUser(u);

  const logout = async () => {
    await authService.logout().catch(() => {});
    universalLogout();
    setUser(null);
  };

  return (
    <CommunityAuthContext.Provider value={{ user, refresh, setUserFromCallback, logout }}>
      {children}
    </CommunityAuthContext.Provider>
  );
};

// Valor inerte cuando no hay CommunityAuthProvider montado (Login Universal
// email/password). Evita que los componentes revienten al desestructurar.
// user: null = "sin sesión de comunidad".
const INERT_COMMUNITY_AUTH = {
  user: null,
  refresh: async () => null,
  setUserFromCallback: () => {},
  logout: async () => {},
};

export const useCommunityAuth = () => {
  const ctx = useContext(CommunityAuthContext);
  if (!ctx) return INERT_COMMUNITY_AUTH;
  return ctx;
};