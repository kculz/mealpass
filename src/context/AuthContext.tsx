import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { getDatabase } from '@/src/database/connection';
import {
  createInitialAdministrator,
  hasAdministratorAccount,
  loadSessionUser,
  signIn as authenticate,
  signOut as endSession,
  type AuthUser,
} from '@/src/features/auth/auth.service';
import type { InitialSetupInput, LoginInput } from '@/src/features/auth/auth.schemas';

export type AuthState =
  | { status: 'loading' }
  | { status: 'setup-required' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: AuthUser }
  | { status: 'error'; message: string };

type AuthContextValue = {
  state: AuthState;
  refresh: () => Promise<void>;
  createAdministrator: (input: InitialSetupInput) => Promise<AuthUser>;
  signIn: (input: LoginInput) => Promise<AuthUser>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to initialize the local account store.';
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  const refresh = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      await getDatabase();
      const user = await loadSessionUser();
      if (user) {
        setState({ status: 'signed-in', user });
      } else {
        setState({ status: (await hasAdministratorAccount()) ? 'signed-out' : 'setup-required' });
      }
    } catch (error) {
      setState({ status: 'error', message: errorMessage(error) });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createAdministrator = useCallback(async (input: InitialSetupInput) => {
    const user = await createInitialAdministrator(input);
    setState({ status: 'signed-in', user });
    return user;
  }, []);

  const signIn = useCallback(async (input: LoginInput) => {
    const user = await authenticate(input);
    setState({ status: 'signed-in', user });
    return user;
  }, []);

  const signOut = useCallback(async () => {
    await endSession();
    setState({ status: 'signed-out' });
  }, []);

  const value = useMemo(
    () => ({ state, refresh, createAdministrator, signIn, signOut }),
    [state, refresh, createAdministrator, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
