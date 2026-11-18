import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { CalendarDays, Check, Save } from 'lucide-react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  getConferenceSettings,
  updateConferenceSettings,
  type ConferenceSettings,
} from '@/src/features/conferences/conference.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; conference: ConferenceSettings }
  | { status: 'missing' }
  | { status: 'error'; message: string };

const mealNames: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner'];

export default function ConferenceSettingsScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [enabledMeals, setEnabledMeals] = useState<MealType[]>([]);
  const [servingTimes, setServingTimes] = useState<Record<MealType, string>>({
    breakfast: '07:00',
    lunch: '12:00',
    dinner: '18:00',
  });
  const [allowPartialPayment, setAllowPartialPayment] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const loadConference = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      const conference = await getConferenceSettings(auth.user.id);
      if (!conference) {
        setScreenState({ status: 'missing' });
        return;
      }
      setName(conference.name);
      setVenue(conference.venue);
      setStartDate(conference.startDate);
      setEndDate(conference.endDate);
      setEnabledMeals(conference.meals.map((meal) => meal.mealType));
      setServingTimes((current) => ({
        ...current,
        ...Object.fromEntries(conference.meals.map((meal) => [meal.mealType, meal.servingTime])),
      }));
      setAllowPartialPayment(conference.allowPartialPayment);
      setScreenState({ status: 'loaded', conference });
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load conference settings.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadConference();
    }, [loadConference]),
  );

  async function saveConference() {
    if (auth.status !== 'signed-in') return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateConferenceSettings(auth.user.id, {
        name,
        venue,
        startDate,
        endDate,
        allowPartialPayment,
        meals: mealOrder
          .filter((mealType) => enabledMeals.includes(mealType))
          .map((mealType) => ({ mealType, servingTime: servingTimes[mealType] })),
      });
      setFeedback({ kind: 'success', text: 'Conference settings saved.' });
      await loadConference();
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not save conference settings.',
      });
    } finally {
      setSaving(false);
    }
  }

  function toggleMeal(mealType: MealType) {
    setEnabledMeals((current) =>
      current.includes(mealType)
        ? current.filter((meal) => meal !== mealType)
        : [...current, mealType],
    );
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-7 md:px-8">
        <View className="flex-row flex-wrap items-start justify-between gap-4">
          <PageHeader
            eyebrow="ACTIVE CONFERENCE"
            title="Conference settings"
            description="Update dates, venue, enabled meals, serving times, and the partial-payment rule."
          />
          <Pressable
            accessibilityRole="button"
            className="h-11 justify-center rounded-xl bg-surface-2 px-4 dark:bg-surface-2-dark"
            onPress={() => router.push('/conference/new')}
          >
            <Text className="font-inter-semibold text-sm text-accent">Start new conference</Text>
          </Pressable>
        </View>
        {screenState.status === 'loading' && (
          <Panel className="mt-6">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading conference settings…
            </Text>
          </Panel>
        )}
        {screenState.status === 'missing' && (
          <Panel className="mt-6">
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              No active conference
            </Text>
            <Text className="mt-2 font-inter text-sm text-muted dark:text-muted-dark">
              Set up the first administrator and conference before changing conference settings.
            </Text>
          </Panel>
        )}
        {screenState.status === 'error' && (
          <Panel className="mt-6">
            <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
              onPress={() => void loadConference()}
            >
              <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
            </Pressable>
          </Panel>
        )}
        {screenState.status === 'loaded' && (
          <View className="mt-6 gap-5">
            <Panel>
              <SectionHeading icon={<CalendarDays color={palette.accent} size={19} />} title="Conference details" />
              <View className="mt-4 gap-4">
                <Field label="Conference name" onChangeText={setName} value={name} />
                <Field label="Venue" onChangeText={setVenue} value={venue} />
                <View className="flex-row flex-wrap gap-4">
                  <Field
                    className="min-w-[180px] flex-1"
                    label="Start date (YYYY-MM-DD)"
                    onChangeText={setStartDate}
                    value={startDate}
                  />
                  <Field
                    className="min-w-[180px] flex-1"
                    label="End date (YYYY-MM-DD)"
                    onChangeText={setEndDate}
                    value={endDate}
                  />
                </View>
              </View>
            </Panel>

            <Panel>
              <SectionHeading title="Meals and serving times" />
              <View className="mt-4 gap-3">
                {mealOrder.map((mealType) => {
                  const selected = enabledMeals.includes(mealType);
                  return (
                    <View
                      key={mealType}
                      className="flex-row flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3 dark:border-border-dark"
                    >
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        className="flex-row items-center gap-3"
                        onPress={() => toggleMeal(mealType)}
                      >
                        <View
                          className={`h-5 w-5 items-center justify-center rounded border ${
                            selected ? 'border-accent bg-accent' : 'border-border dark:border-border-dark'
                          }`}
                        >
                          {selected && <Check color={palette.white} size={13} />}
                        </View>
                        <Text className="font-inter-medium text-sm text-ink dark:text-ink-dark">
                          {mealNames[mealType]}
                        </Text>
                      </Pressable>
                      <Field
                        className="w-32"
                        editable={selected}
                        label="Serving time"
                        onChangeText={(value) =>
                          setServingTimes((current) => ({ ...current, [mealType]: value }))
                        }
                        value={servingTimes[mealType]}
                      />
                    </View>
                  );
                })}
              </View>
            </Panel>

            <Panel>
              <SectionHeading title="Payment eligibility" />
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: allowPartialPayment }}
                className="mt-4 flex-row items-start gap-3"
                onPress={() => setAllowPartialPayment((current) => !current)}
              >
                <View
                  className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
                    allowPartialPayment
                      ? 'border-accent bg-accent'
                      : 'border-border dark:border-border-dark'
                  }`}
                >
                  {allowPartialPayment && <Check color={palette.white} size={13} />}
                </View>
                <View className="flex-1">
                  <Text className="font-inter-medium text-sm text-ink dark:text-ink-dark">
                    Allow meal redemption with partial payment
                  </Text>
                  <Text className="mt-1 font-inter text-xs leading-5 text-muted dark:text-muted-dark">
                    This rule will be applied by meal verification in a later phase.
                  </Text>
                </View>
              </Pressable>
            </Panel>

            {feedback && (
              <Text
                accessibilityLiveRegion="polite"
                className={`font-inter-medium text-sm ${
                  feedback.kind === 'error' ? 'text-danger' : 'text-accent'
                }`}
              >
                {feedback.text}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              className={`h-12 flex-row items-center justify-center gap-2 rounded-xl bg-navy dark:bg-accent ${
                saving ? 'opacity-60' : 'active:opacity-80'
              }`}
              disabled={saving}
              onPress={() => void saveConference()}
            >
              <Save color={palette.white} size={17} />
              <Text className="font-inter-semibold text-sm text-white">
                {saving ? 'Saving…' : 'Save conference settings'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
}

function SectionHeading({ icon, title }: { icon?: React.ReactNode; title: string }) {
  return (
    <View className="flex-row items-center gap-2">
      {icon}
      <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">{title}</Text>
    </View>
  );
}

function Field({
  className = '',
  editable = true,
  label,
  onChangeText,
  value,
}: {
  className?: string;
  editable?: boolean;
  label: string;
  onChangeText: (value: string) => void;
  value: string;
}) {
  return (
    <View className={className}>
      <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
      <TextInput
        editable={editable}
        onChangeText={onChangeText}
        value={value}
        className="h-11 rounded-xl border border-border bg-surface px-3 font-inter text-sm text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
      />
    </View>
  );
}
