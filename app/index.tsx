import { Redirect } from 'expo-router';

import { StartupState } from '@/src/components/StartupState';
import { useAuth } from '@/src/context/AuthContext';

export default function StartupScreen() {
  const { refresh, state } = useAuth();

  if (state.status === 'loading') return <StartupState />;
  if (state.status === 'error') {
    return <StartupState message={state.message} onRetry={() => void refresh()} />;
  }
  if (state.status === 'setup-required') return <Redirect href="/setup" />;
  if (state.status === 'signed-out') return <Redirect href="/login" />;
  return <Redirect href={state.user.role === 'admin' ? '/dashboard' : '/verify'} />;
}
