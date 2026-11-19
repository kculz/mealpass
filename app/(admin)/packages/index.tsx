import { router, useFocusEffect } from 'expo-router';
import { CalendarRange, Plus, Utensils } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { listPackages, type MealPackage } from '@/src/features/packages/package.service';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; packages: MealPackage[] }
  | { status: 'error'; message: string };

export default function PackagesScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });

  const loadPackages = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      setScreenState({ status: 'loaded', packages: await listPackages(auth.user.id) });
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load meal packages.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadPackages();
    }, [loadPackages]),
  );

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-7xl px-5 pb-10 pt-7 md:px-8 lg:px-10">
        <View className="flex-row flex-wrap items-start justify-between gap-4">
          <PageHeader
            title="Meal packages"
            description="Create reusable date-and-meal packages for participant registrations."
          />
          <Pressable
            accessibilityRole="button"
            className="h-12 flex-row items-center justify-center gap-2 rounded-xl bg-navy px-4 dark:bg-accent"
            onPress={() => router.push('/packages/create')}
          >
            <Plus color="#FFFFFF" size={18} />
            <Text className="font-inter-semibold text-sm text-white">Create package</Text>
          </Pressable>
        </View>

        <View className="mt-6 gap-3">
          {screenState.status === 'loading' && (
            <Panel>
              <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                Loading packages…
              </Text>
            </Panel>
          )}
          {screenState.status === 'error' && (
            <Panel>
              <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
              <Pressable
                accessibilityRole="button"
                className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
                onPress={() => void loadPackages()}
              >
                <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
              </Pressable>
            </Panel>
          )}
          {screenState.status === 'loaded' &&
            (screenState.packages.length === 0 ? (
              <Panel className="items-center px-6 py-12">
                <Utensils color="#2563EB" size={25} />
                <Text className="mt-4 font-inter-semibold text-base text-ink dark:text-ink-dark">
                  No meal packages yet
                </Text>
                <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
                  Create a package with selected dates, meals, and price before registering guests.
                </Text>
              </Panel>
            ) : (
              screenState.packages.map((mealPackage) => (
                <PackageCard key={mealPackage.id} mealPackage={mealPackage} />
              ))
            ))}
        </View>
      </View>
    </ScrollView>
  );
}

function PackageCard({ mealPackage }: { mealPackage: MealPackage }) {
  return (
    <Panel>
      <View className="flex-row flex-wrap items-start justify-between gap-3">
        <View className="min-w-[220px] flex-1">
          <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
            {mealPackage.name}
          </Text>
          <View className="mt-2 flex-row items-center gap-2">
            <CalendarRange color="#737B8C" size={15} />
            <Text className="font-inter text-xs text-muted dark:text-muted-dark">
              {mealPackage.dates.join(', ')}
            </Text>
          </View>
          <View className="mt-2 flex-row flex-wrap gap-2">
            {mealPackage.meals.map((meal) => (
              <Text
                key={meal}
                className="rounded-full bg-surface-2 px-2.5 py-1 font-inter-medium text-[11px] capitalize text-muted dark:bg-surface-2-dark dark:text-muted-dark"
              >
                {meal}
              </Text>
            ))}
          </View>
        </View>
        <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
          {mealPackage.priceMinorUnits.toLocaleString()} minor units
        </Text>
      </View>
    </Panel>
  );
}
