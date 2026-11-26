import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, Search, UserRound, XCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { getCurrentMealDate, isMealType, searchVerificationRegistrations, verifyMeal } from '@/src/features/verification/verification.service';
import type {
  RegistrationMatch,
  VerificationResult,
} from '@/src/features/verification/verification.service';
import { signalVerificationResult } from '@/src/features/verification/verification-feedback';
import { palette } from '@/src/theme/colors';

export default function ManualSearchScreen() {
  const { meal: rawMeal } = useLocalSearchParams<{ meal?: string }>();
  const meal = typeof rawMeal === 'string' && isMealType(rawMeal) ? rawMeal : null;
  const { state: auth } = useAuth();
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<RegistrationMatch[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<RegistrationMatch | null>(null);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSearch() {
    if (auth.status !== 'signed-in') return;
    if (!meal) {
      setError('Choose a meal on the verification screen before searching.');
      return;
    }
    if (query.trim().length < 2) {
      setError('Enter at least two characters to search.');
      return;
    }

    setSearching(true);
    setError(null);
    setSearched(false);
    setSelected(null);
    setResult(null);
    try {
      setMatches(await searchVerificationRegistrations(auth.user.id, query));
      setSearched(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not search participants.');
    } finally {
      setSearching(false);
    }
  }

  async function handleVerify() {
    if (auth.status !== 'signed-in' || !meal || !selected || verifying) return;
    setVerifying(true);
    setError(null);
    setResult(null);
    try {
      const verification = await verifyMeal({
        cardId: selected.cardId,
        meal,
        mealDate: getCurrentMealDate(),
        attendantId: auth.user.id,
      });
      setResult(verification);
      signalVerificationResult(verification.approved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Meal verification failed. Please retry.');
    } finally {
      setVerifying(false);
    }
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-3xl px-5 pb-10 pt-6 md:px-8">
        <Pressable
          accessibilityRole="button"
          className="mb-6 flex-row items-center gap-2 self-start"
          onPress={() => router.back()}
        >
          <ArrowLeft color={palette.muted} size={17} />
          <Text className="font-inter-medium text-sm text-muted dark:text-muted-dark">
            Back to meal verification
          </Text>
        </Pressable>
        <PageHeader
          eyebrow={meal ? `${meal.toUpperCase()} · ${getCurrentMealDate()}` : 'MEAL LOOKUP'}
          title="Find a participant"
          description="Search by participant name or registration number, then verify using the same eligibility checks as QR scanning."
        />
        {!meal && (
          <Panel className="mt-6 border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30">
            <Text className="font-inter-medium text-sm text-danger">
              Choose a meal on the verification screen before searching.
            </Text>
          </Panel>
        )}

        <Panel className="mt-6">
          <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">
            Participant name or registration number
          </Text>
          <View className="flex-row gap-2">
            <View className="h-12 flex-1 flex-row items-center rounded-xl border border-border bg-surface px-3 dark:border-border-dark dark:bg-surface-dark">
              <Search color={palette.muted} size={17} />
              <TextInput
                autoCapitalize="none"
                className="ml-2 flex-1 font-inter text-sm text-ink dark:text-ink-dark"
                onChangeText={(value) => {
                  setQuery(value);
                  setMatches([]);
                  setSearched(false);
                  setSelected(null);
                  setResult(null);
                  setError(null);
                }}
                onSubmitEditing={() => void handleSearch()}
                placeholder="Name or MP-2026-00001"
                placeholderTextColor={palette.placeholder}
                returnKeyType="search"
                value={query}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: searching || !meal }}
              className={`h-12 flex-row items-center gap-2 rounded-xl bg-navy px-4 dark:bg-accent ${
                searching || !meal ? 'opacity-50' : 'active:opacity-80'
              }`}
              disabled={searching || !meal}
              onPress={() => void handleSearch()}
            >
              <Search color={palette.white} size={16} />
              <Text className="font-inter-semibold text-sm text-white">
                {searching ? 'Searching…' : 'Search'}
              </Text>
            </Pressable>
          </View>
          {error && (
            <Text accessibilityLiveRegion="polite" className="mt-3 font-inter-medium text-sm text-danger">
              {error}
            </Text>
          )}
        </Panel>

        {searched && matches.length === 0 && (
          <Panel className="mt-4 items-center px-6 py-9">
            <UserRound color={palette.accent} size={24} />
            <Text className="mt-3 font-inter-semibold text-sm text-ink dark:text-ink-dark">
              No matching registrations
            </Text>
            <Text className="mt-1 text-center font-inter text-xs text-muted dark:text-muted-dark">
              Check the spelling or registration number and try again.
            </Text>
          </Panel>
        )}

        {matches.length > 0 && (
          <View className="mt-4 gap-3">
            <Text className="font-inter-semibold text-sm text-ink dark:text-ink-dark">
              Search results
            </Text>
            {matches.map((match) => (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: selected?.registrationId === match.registrationId }}
                className="rounded-2xl"
                key={match.registrationId}
                onPress={() => {
                  setSelected(match);
                  setResult(null);
                }}
              >
                <Panel
                  className={`flex-row flex-wrap items-center justify-between gap-3 ${
                    selected?.registrationId === match.registrationId
                      ? 'border-accent'
                      : ''
                  }`}
                >
                  <View>
                    <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                      {match.participantName}
                    </Text>
                    <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
                      {match.registrationNumber} · {match.packageName}
                    </Text>
                  </View>
                  <Text
                    className={`font-inter-medium text-xs capitalize ${
                      match.registrationStatus === 'active'
                        ? 'text-accent'
                        : 'text-danger'
                    }`}
                  >
                    {match.registrationStatus}
                  </Text>
                </Panel>
              </Pressable>
            ))}
          </View>
        )}

        {selected && meal && (
          <Panel className="mt-4">
            <Text className="font-inter-medium text-sm text-ink dark:text-ink-dark">
              Verify {meal} for {selected.participantName}?
            </Text>
            <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
              Eligibility will be checked and, if approved, the meal will be redeemed immediately.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: verifying || result?.approved === true }}
              className={`mt-4 h-11 flex-row items-center justify-center gap-2 rounded-xl bg-navy px-4 dark:bg-accent ${
                verifying || result?.approved === true ? 'opacity-50' : 'active:opacity-80'
              }`}
              disabled={verifying || result?.approved === true}
              onPress={() => void handleVerify()}
            >
              <Check color={palette.white} size={16} />
              <Text className="font-inter-semibold text-sm text-white">
                {verifying ? 'Checking eligibility…' : `Verify ${meal}`}
              </Text>
            </Pressable>
          </Panel>
        )}

        {result && (
          <Panel
            className={`mt-4 ${
              result.approved
                ? 'border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40'
                : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
            }`}
          >
            <View className="flex-row items-start gap-3">
              {result.approved ? (
                <Check color={palette.success} size={20} />
              ) : (
                <XCircle color={palette.danger} size={20} />
              )}
              <View className="flex-1">
                <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                  {result.approved ? 'Meal approved' : 'Meal not approved'}
                </Text>
                {result.approved ? (
                  <>
                    <Text className="mt-2 font-inter-medium text-sm text-ink dark:text-ink-dark">
                      {result.participantName} · {result.registrationNumber}
                    </Text>
                    <Text className="mt-1 font-inter text-sm capitalize text-muted dark:text-muted-dark">
                      {result.meal} · {result.mealDate} ·{' '}
                      {new Date(result.redeemedAt).toLocaleTimeString()}
                    </Text>
                  </>
                ) : (
                  <Text className="mt-2 font-inter text-sm leading-5 text-ink dark:text-ink-dark">
                    {result.message}
                  </Text>
                )}
              </View>
            </View>
          </Panel>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
}
