import { router } from 'expo-router';
import { Plus, Search, UsersRound } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { palette } from '@/src/theme/colors';
import {
  listRegistrations,
  type RegistrationListItem,
} from '@/src/features/registrations/registration.service';

type ListState =
  | { status: 'loading' }
  | { status: 'loaded'; rows: RegistrationListItem[] }
  | { status: 'error'; message: string };

export default function ParticipantsScreen() {
  const { state: auth } = useAuth();
  const [listState, setListState] = useState<ListState>({ status: 'loading' });
  const [search, setSearch] = useState('');
  const loadRegistrations = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setListState({ status: 'loading' });
    try {
      const rows = await listRegistrations(auth.user.id);
      setListState({ status: 'loaded', rows });
    } catch (error) {
      setListState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load participants.',
      });
    }
  }, [auth]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations]);

  const filteredRows =
    listState.status === 'loaded'
      ? listState.rows.filter((row) => {
          const query = search.trim().toLowerCase();
          return (
            !query ||
            row.participantName.toLowerCase().includes(query) ||
            row.registrationNumber.toLowerCase().includes(query)
          );
        })
      : [];

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-7xl px-5 pb-10 pt-7 md:px-8 lg:px-10">
        <View className="flex-row flex-wrap items-start justify-between gap-4">
          <PageHeader
            title="Participants"
            description="Register conference guests and manage their meal packages."
          />
          <Pressable
            accessibilityRole="button"
            className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-navy px-4 active:opacity-80 dark:bg-accent"
            onPress={() => router.push('/participants/register')}
          >
            <Plus color={palette.white} size={18} />
            <Text className="font-inter-semibold text-sm text-white">Register participant</Text>
          </Pressable>
        </View>

        <View className="mt-6 h-12 flex-row items-center rounded-xl border border-border bg-surface px-4 dark:border-border-dark dark:bg-surface-dark">
          <Search color={palette.muted} size={17} />
          <TextInput
            onChangeText={setSearch}
            placeholder="Search name or registration number"
            placeholderTextColor={palette.placeholder}
            value={search}
            className="ml-3 flex-1 font-inter text-sm text-ink dark:text-ink-dark"
          />
        </View>

        <View className="mt-5">
          {listState.status === 'loading' && (
            <Panel>
              <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                Loading participants…
              </Text>
            </Panel>
          )}
          {listState.status === 'error' && (
            <Panel>
              <Text className="font-inter-medium text-sm text-danger">{listState.message}</Text>
              <Pressable
                accessibilityRole="button"
                className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
                onPress={() => void loadRegistrations()}
              >
                <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
              </Pressable>
            </Panel>
          )}
          {listState.status === 'loaded' && filteredRows.length === 0 && (
            <Panel className="items-center px-6 py-12">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-surface-2 dark:bg-surface-2-dark">
                <UsersRound color={palette.accent} size={25} />
              </View>
              <Text className="mt-4 font-inter-semibold text-base text-ink dark:text-ink-dark">
                {search.trim() ? 'No matching participants' : 'No participants registered yet'}
              </Text>
              <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
                {search.trim()
                  ? 'Try another name or registration number.'
                  : 'Only administrators can add participants and assign meal entitlements.'}
              </Text>
            </Panel>
          )}
          {listState.status === 'loaded' && filteredRows.length > 0 && (
            <View className="gap-3">
              {filteredRows.map((row) => (
                <RegistrationRow key={row.id} registration={row} />
              ))}
            </View>
          )}
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
}

function RegistrationRow({ registration }: { registration: RegistrationListItem }) {
  const statusStyles = {
    paid: 'bg-blue-50 text-accent dark:bg-blue-950 dark:text-blue-300',
    waived: 'bg-surface-2 text-navy dark:bg-surface-2-dark dark:text-blue-200',
    partial: 'bg-red-50 text-crimson dark:bg-red-950 dark:text-red-300',
    pending: 'bg-surface-2 text-muted dark:bg-surface-2-dark dark:text-muted-dark',
  }[registration.paymentStatus];

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({
          pathname: '/participants/[registrationId]',
          params: { registrationId: String(registration.id) },
        })
      }
    >
      <Panel className="flex-row items-center justify-between gap-4">
      <View className="min-w-0 flex-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
            {registration.participantName}
          </Text>
          <Text className={`rounded-full px-2.5 py-1 font-inter-semibold text-[10px] capitalize ${statusStyles}`}>
            {registration.paymentStatus}
          </Text>
        </View>
        <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
          {registration.registrationNumber} · {registration.packageName}
        </Text>
      </View>
      <Text className="font-inter-medium text-xs text-muted dark:text-muted-dark">
        {new Date(registration.createdAt).toLocaleDateString()}
      </Text>
      </Panel>
    </Pressable>
  );
}
