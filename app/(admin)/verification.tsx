import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  CircleX,
  Clock3,
  Coffee,
  QrCode,
  Search,
  UserRound,
  Utensils,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel, SectionTitle } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { parseCardQrPayload } from '@/src/features/cards/card.service';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import { signalVerificationResult } from '@/src/features/verification/verification-feedback';
import {
  getCurrentMealDate,
  getVerificationOptions,
  listRecentScans,
  searchVerificationRegistrations,
  verifyMeal,
  type RecentScan,
  type RegistrationMatch,
  type VerificationOptions,
  type VerificationResult,
} from '@/src/features/verification/verification.service';
import { palette } from '@/src/theme/colors';

type ScreenResult =
  | VerificationResult
  | { approved: false; reason: 'INVALID_QR_PAYLOAD' | 'VERIFICATION_ERROR'; message: string };

export default function AdminVerificationScreen() {
  const { state: auth } = useAuth();
  const [options, setOptions] = useState<VerificationOptions | null>(null);
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMeal, setSelectedMeal] = useState<MealType | null>(null);
  const [mealConfigExpanded, setMealConfigExpanded] = useState(false);
  const [recentExpanded, setRecentExpanded] = useState(false);
  const [mode, setMode] = useState<'manual' | 'camera'>('camera');
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<RegistrationMatch[]>([]);
  const [searched, setSearched] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<ScreenResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const processingRef = useRef(false);

  const loadData = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setLoading(true);
    setError(null);
    try {
      const [opts, scans] = await Promise.all([
        getVerificationOptions(auth.user.id),
        listRecentScans(auth.user.id, 10),
      ]);
      setOptions(opts);
      setRecentScans(scans);
      setSelectedMeal((current) =>
        current && opts?.meals.some((m) => m.meal === current)
          ? current
          : opts?.meals[0]?.meal ?? null,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load meal service.');
    } finally {
      setLoading(false);
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  async function handleSearch() {
    if (auth.status !== 'signed-in' || !selectedMeal) return;
    if (query.trim().length < 2) {
      setError('Enter at least 2 characters to search.');
      return;
    }
    setError(null);
    setResult(null);
    try {
      setMatches(await searchVerificationRegistrations(auth.user.id, query));
      setSearched(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Search failed.');
    }
  }

  async function verifyRegistration(cardId: string) {
    if (auth.status !== 'signed-in' || !selectedMeal || verifying) return;
    setVerifying(true);
    setError(null);
    try {
      const verification = await verifyMeal({
        cardId,
        meal: selectedMeal,
        mealDate: getCurrentMealDate(),
        attendantId: auth.user.id,
      });
      setResult(verification);
      signalVerificationResult(verification.approved);
      if (verification.approved) {
        setRecentScans(await listRecentScans(auth.user.id, 10));
      }
    } catch (cause) {
      setResult({
        approved: false,
        reason: 'VERIFICATION_ERROR',
        message: cause instanceof Error ? cause.message : 'Could not verify meal.',
      });
      signalVerificationResult(false);
    } finally {
      setVerifying(false);
    }
  }

  const handleBarcodeScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      if (processingRef.current || !selectedMeal || auth.status !== 'signed-in') return;
      processingRef.current = true;
      setVerifying(true);
      try {
        const payload = parseCardQrPayload(data);
        const verification = await verifyMeal({
          cardId: payload.cardId,
          meal: selectedMeal,
          mealDate: getCurrentMealDate(),
          attendantId: auth.user.id,
        });
        setResult(verification);
        signalVerificationResult(verification.approved);
        if (verification.approved) {
          setRecentScans(await listRecentScans(auth.user.id, 10));
        }
      } catch (cause) {
        setResult({
          approved: false,
          reason: 'INVALID_QR_PAYLOAD',
          message: cause instanceof Error ? cause.message : 'Invalid MealPass QR code.',
        });
        signalVerificationResult(false);
      } finally {
        setVerifying(false);
      }
    },
    [auth, selectedMeal],
  );

  function resetScan() {
    processingRef.current = false;
    setResult(null);
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-5xl px-5 pb-10 pt-7 md:px-8">
        <PageHeader
          eyebrow={options?.conferenceName ?? 'MEAL SERVICE'}
          title="Meal verification"
          description="Select the meal being served, then scan a QR card or search by name."
        />

        {loading && (
          <Panel className="mt-7">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading meal service…
            </Text>
          </Panel>
        )}

        {!loading && !options && (
          <Panel className="mt-7">
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              No active conference
            </Text>
            <Text className="mt-2 font-inter text-sm text-muted dark:text-muted-dark">
              Create or activate a conference before verifying meals.
            </Text>
          </Panel>
        )}

        {options && (
          <>
            <Panel className="mt-6 p-4">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: mealConfigExpanded }}
                className="flex-row items-center justify-between gap-3"
                onPress={() => setMealConfigExpanded((current) => !current)}
              >
                <View className="flex-row items-center gap-3">
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-surface-2 dark:bg-surface-2-dark">
                    {selectedMeal === 'breakfast' ? (
                      <Coffee color={palette.accent} size={18} />
                    ) : selectedMeal === 'lunch' ? (
                      <Utensils color={palette.accent} size={18} />
                    ) : (
                      <Clock3 color={palette.accent} size={18} />
                    )}
                  </View>
                  <View>
                    <Text className="font-inter-semibold text-sm capitalize text-ink dark:text-ink-dark">
                      Serving: {selectedMeal ?? 'Select meal'}
                    </Text>
                    <Text className="mt-0.5 font-inter text-xs text-muted dark:text-muted-dark">
                      {getCurrentMealDate()} ·{' '}
                      {options.meals.find((m) => m.meal === selectedMeal)?.servingTime ?? ''}
                    </Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-1">
                  <Text className="font-inter-semibold text-xs text-accent">
                    {mealConfigExpanded ? 'Done' : 'Change'}
                  </Text>
                  {mealConfigExpanded ? (
                    <ChevronUp color={palette.accent} size={16} />
                  ) : (
                    <ChevronDown color={palette.accent} size={16} />
                  )}
                </View>
              </Pressable>

              {mealConfigExpanded && (
                <View className="mt-4 gap-2 border-t border-border pt-4 dark:border-border-dark sm:flex-row">
                  {options.meals.map((meal) => {
                    const selected = selectedMeal === meal.meal;
                    return (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        className={`flex-1 flex-row items-center gap-3 rounded-xl border p-3 ${
                          selected
                            ? 'border-accent bg-blue-50 dark:bg-blue-950/50'
                            : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
                        }`}
                        key={meal.meal}
                        onPress={() => {
                          setSelectedMeal(meal.meal);
                          setMealConfigExpanded(false);
                          resetScan();
                        }}
                      >
                        <View className="flex-1">
                          <Text className="font-inter-semibold text-sm capitalize text-ink dark:text-ink-dark">
                            {meal.meal}
                          </Text>
                          <Text className="mt-0.5 font-inter text-xs text-muted dark:text-muted-dark">
                            {meal.servingTime}
                          </Text>
                        </View>
                        {selected && <Check color={palette.accent} size={16} />}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Panel>

            <View className="mt-4 flex-row gap-3">
              <Pressable
                accessibilityRole="button"
                className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl border py-3 ${
                  mode === 'camera'
                    ? 'border-accent bg-accent'
                    : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
                }`}
                onPress={() => {
                  setMode('camera');
                  resetScan();
                }}
              >
                <QrCode color={mode === 'camera' ? palette.white : palette.muted} size={17} />
                <Text
                  className={`font-inter-semibold text-sm ${
                    mode === 'camera' ? 'text-white' : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  Scan QR card
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl border py-3 ${
                  mode === 'manual'
                    ? 'border-accent bg-accent'
                    : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
                }`}
                onPress={() => {
                  setMode('manual');
                  resetScan();
                }}
              >
                <Search color={mode === 'manual' ? palette.white : palette.muted} size={17} />
                <Text
                  className={`font-inter-semibold text-sm ${
                    mode === 'manual' ? 'text-white' : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  Manual lookup
                </Text>
              </Pressable>
            </View>

            {mode === 'manual' ? (
              <Panel className="mt-5">
                <View className="flex-row gap-3">
                  <View className="h-12 flex-1 flex-row items-center rounded-xl border border-border bg-canvas px-3 dark:border-border-dark dark:bg-canvas-dark">
                    <Search color={palette.muted} size={17} />
                    <TextInput
                      className="ml-2 flex-1 font-inter text-sm text-ink dark:text-ink-dark"
                      onChangeText={setQuery}
                      onSubmitEditing={() => void handleSearch()}
                      placeholder="Name or registration number"
                      placeholderTextColor={palette.placeholder}
                      returnKeyType="search"
                      value={query}
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    className="h-12 justify-center rounded-xl bg-accent px-5 active:opacity-80"
                    onPress={() => void handleSearch()}
                  >
                    <Text className="font-inter-semibold text-sm text-white">Search</Text>
                  </Pressable>
                </View>

                {error && <Text className="mt-3 font-inter-medium text-sm text-danger">{error}</Text>}

                {searched && matches.length === 0 && (
                  <Text className="mt-4 font-inter text-sm text-muted dark:text-muted-dark">
                    No matching participants found.
                  </Text>
                )}

                {matches.length > 0 && (
                  <View className="mt-4 gap-2">
                    {matches.map((match) => (
                      <View
                        className="flex-row items-center justify-between gap-3 rounded-xl bg-surface-2 p-3 dark:bg-surface-2-dark"
                        key={match.registrationId}
                      >
                        <View className="flex-row items-center gap-3">
                          <UserRound color={palette.accent} size={18} />
                          <View>
                            <Text className="font-inter-semibold text-sm text-ink dark:text-ink-dark">
                              {match.participantName}
                            </Text>
                            <Text className="mt-0.5 font-inter text-xs text-muted dark:text-muted-dark">
                              {match.registrationNumber} · {match.packageName}
                            </Text>
                          </View>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          className="rounded-lg bg-accent px-3.5 py-2 active:opacity-80"
                          disabled={verifying}
                          onPress={() => void verifyRegistration(match.cardId)}
                        >
                          <Text className="font-inter-semibold text-xs text-white">Verify</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}
              </Panel>
            ) : (
              <Panel className="mt-5 items-center">
                {!permission?.granted ? (
                  <View className="items-center py-6">
                    <QrCode color={palette.accent} size={32} />
                    <Text className="mt-3 text-center font-inter-semibold text-base text-ink dark:text-ink-dark">
                      Camera permission needed
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      className="mt-4 rounded-xl bg-accent px-5 py-3 active:opacity-80"
                      onPress={() => void requestPermission()}
                    >
                      <Text className="font-inter-semibold text-sm text-white">Allow camera</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View className="w-full overflow-hidden rounded-2xl bg-navy" style={{ height: 360 }}>
                    <CameraView
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={result ? undefined : (e) => void handleBarcodeScanned(e)}
                      style={{ flex: 1 }}
                    />
                  </View>
                )}
              </Panel>
            )}

            <Modal
              animationType="fade"
              onRequestClose={resetScan}
              transparent
              visible={Boolean(result)}
            >
              <View className="flex-1 items-center justify-center bg-black/65 px-6">
                {result?.approved ? (
                  <View className="w-full max-w-md items-center rounded-2xl border-2 border-emerald-300 bg-emerald-600 p-7">
                    <View className="h-16 w-16 items-center justify-center rounded-full bg-white/20">
                      <Check color={palette.white} size={36} />
                    </View>
                    <Text className="mt-4 text-center font-inter-bold text-2xl text-white">
                      Meal Approved
                    </Text>
                    <View className="mt-3 items-center">
                      <Text className="text-center font-inter-semibold text-base text-white">
                        {result.participantName}
                      </Text>
                      <Text className="mt-1 font-inter-medium text-sm text-emerald-100">
                        {result.registrationNumber}
                      </Text>
                      <Text className="mt-2 font-inter text-xs capitalize text-emerald-50">
                        {result.meal} · {result.mealDate} ·{' '}
                        {new Date(result.redeemedAt).toLocaleTimeString()}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      className="mt-7 h-12 w-full flex-row items-center justify-center gap-2 rounded-xl bg-white px-5 active:opacity-85"
                      onPress={resetScan}
                    >
                      <Text className="font-inter-bold text-sm text-emerald-700">Next</Text>
                      <ArrowRight color="#047857" size={17} />
                    </Pressable>
                  </View>
                ) : result ? (
                  <View className="w-full max-w-md items-center rounded-2xl border-2 border-red-300 bg-crimson p-7">
                    <View className="h-16 w-16 items-center justify-center rounded-full bg-white/20">
                      <CircleX color={palette.white} size={36} />
                    </View>
                    <Text className="mt-4 text-center font-inter-bold text-2xl text-white">
                      Meal Rejected
                    </Text>
                    <Text className="mt-3 text-center font-inter-medium text-base leading-6 text-white">
                      {result.message}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      className="mt-7 h-12 w-full flex-row items-center justify-center gap-2 rounded-xl bg-white px-5 active:opacity-85"
                      onPress={resetScan}
                    >
                      <Text className="font-inter-bold text-sm text-crimson">
                        Dismiss & scan next
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </Modal>

            <Panel className="mt-5 p-4">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: recentExpanded }}
                className="flex-row items-center justify-between"
                onPress={() => setRecentExpanded((current) => !current)}
              >
                <SectionTitle
                  subtitle={`${recentScans.length} verified on this device`}
                  title="Recent scans"
                />
                {recentExpanded ? (
                  <ChevronUp color={palette.muted} size={18} />
                ) : (
                  <ChevronDown color={palette.muted} size={18} />
                )}
              </Pressable>
              {recentExpanded &&
                (recentScans.length === 0 ? (
                  <Text className="mt-4 font-inter text-sm text-muted dark:text-muted-dark">
                    No meals have been redeemed yet.
                  </Text>
                ) : (
                  <View className="mt-4 gap-2">
                    {recentScans.map((scan) => (
                      <View
                        className="flex-row items-center justify-between rounded-xl bg-surface-2 px-4 py-3 dark:bg-surface-2-dark"
                        key={scan.id}
                      >
                        <View>
                          <Text className="font-inter-semibold text-sm text-ink dark:text-ink-dark">
                            {scan.participantName}
                          </Text>
                          <Text className="mt-0.5 font-inter text-xs text-muted dark:text-muted-dark">
                            {scan.registrationNumber} · {scan.mealDate}
                          </Text>
                        </View>
                        <Text className="font-inter-semibold text-xs capitalize text-accent">
                          {scan.meal}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
            </Panel>
          </>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
}
