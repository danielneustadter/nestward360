import type { UserPublic } from '@nestward360/shared';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, clearTokens, getTokens, publicApi, setTokens } from './api';

interface Me extends UserPublic {
  hasSosPin: boolean;
}

interface AuthCtx {
  user: Me | null;
  loading: boolean;
  login(email: string, password: string): Promise<void>;
  register(email: string, password: string, name: string): Promise<void>;
  logout(): Promise<void>;
  refreshMe(): Promise<void>;
}

const Ctx = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    setUser(await api<Me>('/users/me'));
  };

  useEffect(() => {
    (async () => {
      try {
        const { access } = await getTokens();
        if (access) await refreshMe();
      } catch {
        await clearTokens();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleAuth = async (res: any) => {
    await setTokens(res.accessToken, res.refreshToken);
    await refreshMe();
  };

  return (
    <Ctx.Provider
      value={{
        user,
        loading,
        login: async (email, password) => handleAuth(await publicApi('/auth/login', { email, password })),
        register: async (email, password, name) =>
          handleAuth(await publicApi('/auth/register', { email, password, name })),
        logout: async () => {
          await clearTokens();
          setUser(null);
        },
        refreshMe,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
