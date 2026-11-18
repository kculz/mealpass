import { router } from 'expo-router';
import { ArrowLeft, Check, Save } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { createConference } from '@/src/features/conferences/conference.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import { palette } from '@/src/theme/colors';

const mealNames: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner'];

export default function NewConferenceScreen() {
  const { state: auth } = useAuth();
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [enabledMeals, setEnabledMeals] = useState<MealType[]>(mealOrder);
  const [servingTimes, setServingTimes] = useState<Record<MealType, string>>({
    breakfast: '07:00',
    lunch: '12:00',
    dinner: '18:00',
  });
  const [allowPartialPayment, setAllowPartialPayment] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleMeal(meal: MealType) {
    setEnabledMeals((current) =>
      current.includes(meal) ? current.filter((value) => value !== meal) : [...current, meal],
    );
  }

  async function submit() {
    if (auth.status !== 'signed-in') return;
    setSaving(true);
    setError(null);
    try {
      await createConference(auth.user.id, {
        name,
        venue,
        startDate,
        endDate,
        allowPartialPayment,
        meals: mealOrder
          .filter((mealType) => enabledMeals.includes(mealType))
          .map((mealType) => ({ mealType, servingTime: servingTimes[mealType] })),
      });
      router.replace('/dashboard');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the conference.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-6 md:px-8">
        <Pressable
          accessibilityRole="button"
          className="mb-5 flex-row items-center gap-2 self-start"
          onPress={() => router.back()}
        >
          <ArrowLeft color={palette.muted} size={17} />
          <Text className="font-inter-medium text-sm text-muted dark:text-muted-dark">
            Back to conference
          </Text>
        </Pressable>
        <PageHeader
          eyebrow="NEW CONFERENCE"
          title="Set up the next conference"
          description="The current conference will be marked completed and remain available in history."
        />
        <Panel className="mt-6 border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40">
          <Text className="font-inter-medium text-sm leading-6 text-red-900 dark:text-red-100">
            Existing registrations, payments, and meal records will be preserved. Only one
            conference can be active at a time.
          </Text>
        </Panel>

        <View className="mt-5 gap-5">
          <Panel>
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              Conference details
            </Text>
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
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              Meals and serving times
            </Text>
            <View className="mt-4 gap-3">
              {mealOrder.map((meal) => {
                const selected = enabledMeals.includes(meal);
                return (
                  <View
                    key={meal}
                    className="flex-row flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3 dark:border-border-dark"
                  >
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      className="flex-row items-center gap-3"
                      onPress={() => toggleMeal(meal)}
                    >
                      <View
                        className={`h-5 w-5 items-center justify-center rounded border ${
                          selected ? 'border-accent bg-accent' : 'border-border dark:border-border-dark'
                        }`}
                      >
                        {selected && <Check color={palette.white} size={13} />}
                      </View>
                      <Text className="font-inter-medium text-sm text-ink dark:text-ink-dark">
                        {mealNames[meal]}
                      </Text>
                    </Pressable>
                    <Field
                      className="w-32"
                      editable={selected}
                      label="Serving time"
                      onChangeText={(value) =>
                        setServingTimes((current) => ({ ...current, [meal]: value }))
                      }
                      value={servingTimes[meal]}
                    />
                  </View>
                );
              })}
            </View>
          </Panel>

          <Panel>
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              Payment eligibility
            </Text>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: allowPartialPayment }}
              className="mt-4 flex-row items-start gap-3"
              onPress={() => setAllowPartialPayment((current) => !current)}
            >
              <View
                className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
                  allowPartialPayment ? 'border-accent bg-accent' : 'border-border dark:border-border-dark'
                }`}
              >
                {allowPartialPayment && <Check color={palette.white} size={13} />}
              </View>
              <Text className="flex-1 font-inter text-sm leading-6 text-ink dark:text-ink-dark">
                Allow meal redemption with partial payment (applied when meal verification is added).
              </Text>
            </Pressable>
          </Panel>

          {error && (
            <Text accessibilityLiveRegion="polite" className="font-inter-medium text-sm text-danger">
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: saving }}
            className={`h-12 flex-row items-center justify-center gap-2 rounded-xl bg-navy dark:bg-accent ${
              saving ? 'opacity-60' : 'active:opacity-80'
            }`}
            disabled={saving}
            onPress={() => void submit()}
          >
            <Save color={palette.white} size={17} />
            <Text className="font-inter-semibold text-sm text-white">
              {saving ? 'Creating…' : 'Complete current and create conference'}
            </Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAwareScrollView>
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
