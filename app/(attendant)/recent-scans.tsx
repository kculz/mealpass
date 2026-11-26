import { useFocusEffect } from 'expo-router';
import { Clock3, ScanLine } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { listRecentScans, type RecentScan } from '@/src/features/verification/verification.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; scans: RecentScan[] }
  | { status: 'error'; message: string };

export default function RecentScansScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });

  const loadScans = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      setScreenState({ status: 'loaded', scans: await listRecentScans(auth.user.id) });
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load recent meal scans.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadScans();
    }, [loadScans]),
  );

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-7 md:px-8">
        <PageHeader
          title="Recent scans"
          description="Successful meal verifications recorded by your account on this device."
        />
        <View className="mt-6 gap-3">
          {screenState.status === 'loading' && (
            <Panel>
              <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                Loading recent scans…
              </Text>
            </Panel>
          )}
          {screenState.status === 'error' && (
            <Panel>
              <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
              <Pressable
                accessibilityRole="button"
                className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
                onPress={() => void loadScans()}
              >
                <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
              </Pressable>
            </Panel>
          )}
          {screenState.status === 'loaded' &&
            (screenState.scans.length === 0 ? (
              <Panel className="items-center px-6 py-12">
                <ScanLine color={palette.accent} size={25} />
                <Text className="mt-4 font-inter-semibold text-base text-ink dark:text-ink-dark">
                  No successful scans yet
                </Text>
                <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
                  Approved meal verifications will be stored locally and appear here.
                </Text>
              </Panel>
            ) : (
              screenState.scans.map((scan) => (
                <Panel
                  className="flex-row flex-wrap items-center justify-between gap-3"
                  key={scan.id}
                >
                  <View>
                    <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                      {scan.participantName}
                    </Text>
                    <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
                      {scan.registrationNumber} · {scan.mealDate}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="font-inter-semibold text-sm capitalize text-accent">
                      {scan.meal}
                    </Text>
                    <View className="mt-1 flex-row items-center gap-1">
                      <Clock3 color={palette.muted} size={12} />
                      <Text className="font-inter text-xs text-muted dark:text-muted-dark">
                        {new Date(scan.redeemedAt).toLocaleTimeString()}
                      </Text>
                    </View>
                  </View>
                </Panel>
              ))
            ))}
        </View>
      </View>
    </ScrollView>
  );
}
