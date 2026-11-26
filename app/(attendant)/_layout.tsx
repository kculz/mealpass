import { Slot } from 'expo-router';

import { AppShell } from '@/src/components/AppShell';
import { RoleGuard } from '@/src/components/RoleGuard';

export default function AttendantLayout() {
  return (
    <RoleGuard role="attendant">
      <AppShell role="attendant">
        <Slot />
      </AppShell>
    </RoleGuard>
  );
}
