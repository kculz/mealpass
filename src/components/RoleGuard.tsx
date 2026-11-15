import { Redirect } from 'expo-router';
import type { PropsWithChildren } from 'react';

import { StartupState } from '@/src/components/StartupState';
import { useAuth } from '@/src/context/AuthContext';
import type { UserRole } from '@/src/features/auth/auth.service';

export function RoleGuard({ children, role }: PropsWithChildren<{ role: UserRole }>) {
  const { refresh, state } = useAuth();

  if (state.status === 'loading') return <StartupState />;
  if (state.status === 'error') {
    return <StartupState message={state.message} onRetry={() => void refresh()} />;
  }

  if (state.status === 'signed-in' && state.user.role === role) {
    return children;
  }

  if (state.status === 'signed-in') {
    return <Redirect href={state.user.role === 'admin' ? '/dashboard' : '/verify'} />;
  }

  return <Redirect href={state.status === 'setup-required' ? '/setup' : '/login'} />;
}
