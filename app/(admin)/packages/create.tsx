import { router } from 'expo-router';
import { ArrowLeft, Check, Plus, Save, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { createPackage } from '@/src/features/packages/package.service';
import { getActiveConference, type ActiveConference } from '@/src/features/registrations/registration.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import { palette } from '@/src/theme/colors';

type ConferenceState =
  | { status: 'loading' }
  | { status: 'ready'; conference: ActiveConference }
  | { status: 'missing' }
  | { status: 'error'; message: string };

const mealNames: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner'];

export default function CreatePackageScreen() {
  const { state: auth } = useAuth();
  const [conferenceState, setConferenceState] = useState<ConferenceState>({ status: 'loading' });
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [dateMode, setDateMode] = useState<'range' | 'selected'>('range');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateEntry, setDateEntry] = useState('');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [meals, setMeals] = useState<MealType[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConference = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setConferenceState({ status: 'loading' });
    try {
      const conference = await getActiveConference(auth.user.id);
      if (!conference) {
        setConferenceState({ status: 'missing' });
        return;
      }
      setConferenceState({ status: 'ready', conference });
      setStartDate((current) => current || conference.startDate);
      setEndDate((current) => current || conference.endDate);
      setSelectedDates((current) => current.length ? current : [conference.startDate]);
      setMeals((current) => current.length ? current : conference.meals);
    } catch (cause) {
      setConferenceState({
        status: 'error',
        message: cause instanceof Error ? cause.message : 'Could not load conference details.',
      });
    }
  }, [auth]);

  useEffect(() => {
    void loadConference();
  }, [loadConference]);

  function addDate() {
    const date = dateEntry.trim();
    if (!isValidCalendarDate(date)) {
      setError('Use YYYY-MM-DD for each selected date.');
      return;
    }
    if (selectedDates.includes(date)) {
      setError('That date is already selected.');
      return;
    }
    setSelectedDates((current) => [...current, date].sort());
    setDateEntry('');
    setError(null);
  }

  function toggleMeal(meal: MealType) {
    setMeals((current) =>
      current.includes(meal) ? current.filter((value) => value !== meal) : [...current, meal],
    );
  }

  async function savePackage() {
    if (auth.status !== 'signed-in') return;
    const dates = dateMode === 'range' ? expandDateRange(startDate, endDate) : selectedDates;
    setSaving(true);
    setError(null);
    try {
      await createPackage(auth.user.id, {
        name,
        dates,
        meals,
        priceMinorUnits: price.trim() ? Number(price) : Number.NaN,
      });
      router.replace('/packages');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the meal package.');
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
            Back to packages
          </Text>
        </Pressable>
        <PageHeader
          eyebrow="PACKAGE EDITOR"
          title="Create meal package"
          description="Choose consecutive dates or a custom set of dates, then select the included meals."
        />
        {conferenceState.status === 'loading' && (
          <Panel className="mt-6">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading conference details…
            </Text>
          </Panel>
        )}
        {conferenceState.status === 'missing' && (
          <Panel className="mt-6">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Set up an active conference before creating packages.
            </Text>
          </Panel>
        )}
        {conferenceState.status === 'error' && (
          <Panel className="mt-6">
            <Text className="font-inter-medium text-sm text-danger">{conferenceState.message}</Text>
          </Panel>
        )}
        {conferenceState.status === 'ready' && (
          <View className="mt-6 gap-5">
            <Panel>
              <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                {conferenceState.conference.name}
              </Text>
              <Text className="mt-1 font-inter text-sm text-muted dark:text-muted-dark">
                Package dates must fit within {conferenceState.conference.startDate} –{' '}
                {conferenceState.conference.endDate}.
              </Text>
              <View className="mt-4 gap-4">
                <Field label="Package name" onChangeText={setName} value={name} />
                <Field
                  keyboardType="number-pad"
                  label="Price (smallest currency unit)"
                  onChangeText={setPrice}
                  value={price}
                />
              </View>
            </Panel>

            <Panel>
              <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                Package dates
              </Text>
              <View className="mt-3 flex-row gap-2">
                <ModeButton
                  label="Consecutive range"
                  selected={dateMode === 'range'}
                  onPress={() => setDateMode('range')}
                />
                <ModeButton
                  label="Selected dates"
                  selected={dateMode === 'selected'}
                  onPress={() => setDateMode('selected')}
                />
              </View>
              {dateMode === 'range' ? (
                <View className="mt-4 flex-row flex-wrap gap-4">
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
              ) : (
                <View className="mt-4 gap-3">
                  <View className="flex-row items-end gap-2">
                    <Field
                      className="flex-1"
                      label="Add a date (YYYY-MM-DD)"
                      onChangeText={setDateEntry}
                      value={dateEntry}
                    />
                    <Pressable
                      accessibilityRole="button"
                      className="h-11 w-11 items-center justify-center rounded-xl bg-surface-2 dark:bg-surface-2-dark"
                      onPress={addDate}
                    >
                      <Plus color={palette.accent} size={18} />
                    </Pressable>
                  </View>
                  <View className="flex-row flex-wrap gap-2">
                    {selectedDates.map((date) => (
                      <View
                        key={date}
                        className="flex-row items-center gap-2 rounded-full bg-surface-2 px-3 py-2 dark:bg-surface-2-dark"
                      >
                        <Text className="font-inter-medium text-xs text-ink dark:text-ink-dark">
                          {date}
                        </Text>
                        <Pressable
                          accessibilityLabel={`Remove ${date}`}
                          accessibilityRole="button"
                          onPress={() =>
                            setSelectedDates((current) => current.filter((item) => item !== date))
                          }
                        >
                          <X color={palette.muted} size={14} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </Panel>

            <Panel>
              <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                Included meals
              </Text>
              <View className="mt-4 flex-row flex-wrap gap-2">
                {conferenceState.conference.meals.map((meal) => (
                  <Pressable
                    key={meal}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: meals.includes(meal) }}
                    className={`flex-row items-center gap-2 rounded-xl border px-3 py-2.5 ${
                      meals.includes(meal)
                        ? 'border-accent bg-blue-50 dark:bg-blue-950/30'
                        : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
                    }`}
                    onPress={() => toggleMeal(meal)}
                  >
                    {meals.includes(meal) && <Check color={palette.accent} size={15} />}
                    <Text className="font-inter-medium text-sm capitalize text-ink dark:text-ink-dark">
                      {meal}
                    </Text>
                  </Pressable>
                ))}
              </View>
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
              onPress={() => void savePackage()}
            >
              <Save color={palette.white} size={17} />
              <Text className="font-inter-semibold text-sm text-white">
                {saving ? 'Saving…' : 'Save package'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
}

function expandDateRange(startDate: string, endDate: string) {
  if (!isValidCalendarDate(startDate) || !isValidCalendarDate(endDate)) return [];
  const first = new Date(`${startDate}T00:00:00.000Z`);
  const last = new Date(`${endDate}T00:00:00.000Z`);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime()) || first > last) return [];
  const dates: string[] = [];
  for (const date = new Date(first); date <= last; date.setUTCDate(date.getUTCDate() + 1)) {
    dates.push(date.toISOString().slice(0, 10));
  }
  return dates;
}

function isValidCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function ModeButton({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      className={`rounded-xl border px-3 py-2.5 ${
        selected
          ? 'border-accent bg-blue-50 dark:bg-blue-950/30'
          : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
      }`}
      onPress={onPress}
    >
      <Text className={`font-inter-medium text-xs ${selected ? 'text-accent' : 'text-muted dark:text-muted-dark'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function Field({
  className = '',
  keyboardType = 'default',
  label,
  onChangeText,
  value,
}: {
  className?: string;
  keyboardType?: 'default' | 'number-pad';
  label: string;
  onChangeText: (value: string) => void;
  value: string;
}) {
  return (
    <View className={className}>
      <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
      <TextInput
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        value={value}
        className="h-11 rounded-xl border border-border bg-surface px-3 font-inter text-sm text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
      />
    </View>
  );
}
