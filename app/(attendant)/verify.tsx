import { router, useFocusEffect } from 'expo-router';
import { ArrowRight, Check, Clock3, Coffee, QrCode, Utensils } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  getCurrentMealDate,
  getVerificationOptions,
  type VerificationOptions,
} from '@/src/features/verification/verification.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; options: VerificationOptions | null }
  | { status: 'error'; message: string };

export default function AttendantHomeScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });
  const [selectedMeal, setSelectedMeal] = useState<MealType | null>(null);

  const loadOptions = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      const options = await getVerificationOptions(auth.user.id);
      setScreenState({ status: 'loaded', options });
      setSelectedMeal((current) =>
        current && options?.meals.some((meal) => meal.meal === current)
          ? current
          : options?.meals[0]?.meal ?? null,
      );
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load meal service details.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadOptions();
    }, [loadOptions]),
  );

  const options = screenState.status === 'loaded' ? screenState.options : null;
  const meals = options?.meals ?? [];

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-7 md:px-8">
        <PageHeader
          eyebrow={options?.conferenceName ?? 'OFFLINE MEAL SERVICE'}
          title="Meal verification"
          description="Select the meal being served, then verify each participant’s card."
        />

        {screenState.status === 'loading' && (
          <Panel className="mt-7">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading active conference…
            </Text>
          </Panel>
        )}
        {screenState.status === 'error' && (
          <Panel className="mt-7">
            <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
              onPress={() => void loadOptions()}
            >
              <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
            </Pressable>
          </Panel>
        )}
        {screenState.status === 'loaded' && !options && (
          <Panel className="mt-7">
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              No active conference
            </Text>
            <Text className="mt-2 font-inter text-sm leading-6 text-muted dark:text-muted-dark">
              Ask an administrator to set up an active conference before verifying meals.
            </Text>
          </Panel>
        )}
        {options && (
          <>
            <Panel className="mt-7 border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40">
              <View className="flex-row items-start gap-3">
                <View className="mt-0.5 h-9 w-9 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/60">
                  <Check color={palette.accent} size={18} />
                </View>
                <View className="flex-1">
                  <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                    You’re ready to serve
                  </Text>
                  <Text className="mt-1 font-inter text-sm leading-5 text-muted dark:text-muted-dark">
                    {options.startDate} – {options.endDate} · Offline verification is ready
                  </Text>
                </View>
                <View className="rounded-full bg-accent px-2.5 py-1">
                  <Text className="font-inter-semibold text-[11px] text-white">
                    ACTIVE
                  </Text>
                </View>
              </View>
            </Panel>

            {meals.length === 0 ? (
              <Panel className="mt-6">
                <Text className="font-inter-medium text-sm text-muted dark:text-muted-dark">
                  No meals are enabled for this conference.
                </Text>
              </Panel>
            ) : (
              <>
                <Text className="mb-3 mt-8 font-inter-semibold text-sm text-ink dark:text-ink-dark">
                  Select meal · {getCurrentMealDate()}
                </Text>
                <View className="gap-3 sm:flex-row">
                  {meals.map((meal) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selectedMeal === meal.meal }}
                      className={`flex-1 flex-row items-center gap-3 rounded-2xl border p-4 ${
                        selectedMeal === meal.meal
                          ? 'border-accent bg-blue-50 dark:border-accent dark:bg-blue-950/30'
                          : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
                      }`}
                      key={meal.meal}
                      onPress={() => setSelectedMeal(meal.meal)}
                    >
                      <View className="h-10 w-10 items-center justify-center rounded-xl bg-surface-2 dark:bg-surface-2-dark">
                        {mealIcon(meal.meal)}
                      </View>
                      <View className="flex-1">
                        <Text className="font-inter-semibold text-sm capitalize text-ink dark:text-ink-dark">
                          {meal.meal}
                        </Text>
                        <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
                          {meal.servingTime}
                        </Text>
                      </View>
                      {selectedMeal === meal.meal && <Check color={palette.accent} size={17} />}
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </>
        )}

        <Panel className="mt-6 items-center px-6 py-8 md:py-10">
          <View className="h-16 w-16 items-center justify-center rounded-2xl bg-surface-2 dark:bg-surface-2-dark">
            <QrCode color={palette.accent} size={30} />
          </View>
          <Text className="mt-5 text-center font-inter-bold text-xl text-ink dark:text-ink-dark">
            Scan a meal card
          </Text>
          <Text className="mt-2 max-w-md text-center font-inter text-sm leading-6 text-muted dark:text-muted-dark">
            Scan or look up a participant to check eligibility and prevent duplicate meal redemption.
          </Text>
          <Pressable
            accessibilityRole="button"
            className={`mt-6 h-14 w-full max-w-sm flex-row items-center justify-center gap-2 rounded-xl bg-navy px-5 dark:bg-accent ${
              !selectedMeal || !options ? 'opacity-50' : 'active:opacity-80'
            }`}
            disabled={!selectedMeal || !options}
            onPress={() => {
              if (!selectedMeal) return;
              router.push({ pathname: '/scanner', params: { meal: selectedMeal } });
            }}
          >
            <QrCode color={palette.white} size={19} />
            <Text className="font-inter-semibold text-base text-white">Open scanner preview</Text>
            <ArrowRight color={palette.white} size={18} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="mt-4 rounded-lg px-4 py-2"
            disabled={!selectedMeal || !options}
            onPress={() => {
              if (!selectedMeal) return;
              router.push({ pathname: '/manual-search', params: { meal: selectedMeal } });
            }}
          >
            <Text className="font-inter-semibold text-sm text-accent">Look up a participant manually</Text>
          </Pressable>
        </Panel>
      </View>
    </ScrollView>
  );
}

function mealIcon(meal: MealType) {
  if (meal === 'breakfast') return <Coffee color={palette.accent} size={20} />;
  if (meal === 'lunch') return <Utensils color={palette.accent} size={20} />;
  return <Clock3 color={palette.accent} size={20} />;
}
