import { Session } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

interface AuthContextValue {
  session: Session | null;
  isLoading: boolean;
  signOut(): Promise<void>;
}

const defaultValue: AuthContextValue = {
  session: null,
  isLoading: true,
  signOut: async () => {},
};

export const AuthContext = createContext<AuthContextValue>(defaultValue);

export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Keep offline reading usable if Android cannot restore a stored session.
    let pending = true;
    supabase.auth.getSession().then(({ data }) => {
      if (pending) setSession(data.session);
    }).catch(() => {}).finally(() => {
      if (pending) setIsLoading(false);
    });

    // An auth event takes precedence over a slower initial read.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      pending = false;
      setSession(newSession);
      setIsLoading(false);
    });

    return () => {
      pending = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }

  return (
    <AuthContext.Provider value={{ session, isLoading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
