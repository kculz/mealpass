import { Redirect, Stack, usePathname } from 'expo-router';

import { StartupState } from '@/src/components/StartupState';
import { useAuth } from '@/src/context/AuthContext';

export default function AuthLayout() {
  const { refresh, state } = useAuth();
  const pathname = usePathname();

  if (state.status === 'loading') return <StartupState />;
  if (state.status === 'error') {
    return <StartupState message={state.message} onRetry={() => void refresh()} />;
  }
  if (state.status === 'signed-in') {
    return <Redirect href={state.user.role === 'admin' ? '/dashboard' : '/verify'} />;
  }
  if (state.status === 'setup-required' && pathname !== '/setup') {
    return <Redirect href="/setup" />;
  }
  if (state.status === 'signed-out' && pathname === '/setup') {
    return <Redirect href="/login" />;
  }

  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
