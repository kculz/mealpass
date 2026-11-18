import { Slot } from 'expo-router';

import { AppShell } from '@/src/components/AppShell';
import { RoleGuard } from '@/src/components/RoleGuard';

export default function AdminLayout() {
  return (
    <RoleGuard role="admin">
      <AppShell role="admin">
        <Slot />
      </AppShell>
    </RoleGuard>
  );
}
