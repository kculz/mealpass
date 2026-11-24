import { router, useFocusEffect } from 'expo-router';
import { BookUser, Plus, UserRound } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  listAttendantAccounts,
  type AttendantAccount,
} from '@/src/features/auth/auth.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; attendants: AttendantAccount[] }
  | { status: 'error'; message: string };

export default function AttendantsScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });

  const loadAttendants = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      setScreenState({
        status: 'loaded',
        attendants: await listAttendantAccounts(auth.user.id),
      });
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load attendants.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadAttendants();
    }, [loadAttendants]),
  );

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-7xl px-5 pb-10 pt-7 md:px-8 lg:px-10">
        <View className="flex-row flex-wrap items-start justify-between gap-4">
          <PageHeader
            title="Attendants"
            description="Create local accounts for team members who verify conference meals."
          />
          <Pressable
            accessibilityRole="button"
            className="h-11 flex-row items-center gap-2 rounded-xl bg-navy px-4 dark:bg-accent"
            onPress={() => router.push('/attendants/create')}
          >
            <Plus color={palette.white} size={17} />
            <Text className="font-inter-semibold text-sm text-white">Add attendant</Text>
          </Pressable>
        </View>

        <View className="mt-6 gap-3">
          {screenState.status === 'loading' && (
            <Panel>
              <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                Loading attendant accounts…
              </Text>
            </Panel>
          )}
          {screenState.status === 'error' && (
            <Panel>
              <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
              <Pressable
                accessibilityRole="button"
                className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
                onPress={() => void loadAttendants()}
              >
                <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
              </Pressable>
            </Panel>
          )}
          {screenState.status === 'loaded' &&
            (screenState.attendants.length === 0 ? (
              <Panel className="items-center px-6 py-12">
                <BookUser color={palette.accent} size={25} />
                <Text className="mt-4 font-inter-semibold text-base text-ink dark:text-ink-dark">
                  No attendants yet
                </Text>
                <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
                  Add an attendant account so your team can sign in and verify meals.
                </Text>
              </Panel>
            ) : (
              screenState.attendants.map((attendant) => (
                <Panel
                  className="flex-row flex-wrap items-center justify-between gap-3"
                  key={attendant.id}
                >
                  <View className="flex-row items-center gap-3">
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2 dark:bg-surface-2-dark">
                      <UserRound color={palette.accent} size={18} />
                    </View>
                    <View>
                      <Text className="font-inter-semibold text-sm text-ink dark:text-ink-dark">
                        {attendant.displayName}
                      </Text>
                      <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
                        {attendant.email}
                      </Text>
                    </View>
                  </View>
                  <Text
                    className={`font-inter-medium text-xs capitalize ${
                      attendant.status === 'active'
                        ? 'text-accent'
                        : 'text-muted dark:text-muted-dark'
                    }`}
                  >
                    {attendant.status}
                  </Text>
                </Panel>
              ))
            ))}
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
}
