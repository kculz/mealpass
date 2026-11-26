import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, CircleX, Flashlight, FlashlightOff, QrCode } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { parseCardQrPayload } from '@/src/features/cards/card.service';
import { getCurrentMealDate, isMealType, verifyMeal } from '@/src/features/verification/verification.service';
import { signalVerificationResult } from '@/src/features/verification/verification-feedback';
import type { VerificationResult } from '@/src/features/verification/verification.service';
import { palette } from '@/src/theme/colors';

type ScreenResult =
  | VerificationResult
  | { approved: false; reason: 'INVALID_QR_PAYLOAD' | 'VERIFICATION_ERROR'; message: string };

export default function MealScannerScreen() {
  const params = useLocalSearchParams<{ meal?: string }>();
  const meal = typeof params.meal === 'string' && isMealType(params.meal) ? params.meal : null;
  const validMeal = meal !== null;
  const { state: auth } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [result, setResult] = useState<ScreenResult | null>(null);
  const [processing, setProcessing] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const processingRef = useRef(false);

  const resetScanner = useCallback(() => {
    processingRef.current = false;
    setProcessing(false);
    setResult(null);
  }, []);

  const handleBarcodeScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      if (processingRef.current || !meal || auth.status !== 'signed-in') return;
      processingRef.current = true;
      setProcessing(true);

      let payload: ReturnType<typeof parseCardQrPayload>;
      try {
        payload = parseCardQrPayload(data);
      } catch (error) {
        setResult({
          approved: false,
          reason: 'INVALID_QR_PAYLOAD',
          message: error instanceof Error ? error.message : 'This is not a valid MealPass QR code.',
        });
        setProcessing(false);
        signalVerificationResult(false);
        return;
      }

      try {
        const verification = await verifyMeal({
          cardId: payload.cardId,
          meal,
          mealDate: getCurrentMealDate(),
          attendantId: auth.user.id,
        });
        setResult(verification);
        signalVerificationResult(verification.approved);
      } catch (error) {
        setResult({
          approved: false,
          reason: 'VERIFICATION_ERROR',
          message: error instanceof Error ? error.message : 'Meal verification failed. Please retry.',
        });
        signalVerificationResult(false);
      } finally {
        setProcessing(false);
      }
    },
    [auth, meal],
  );

  const openManualSearch = () => {
    if (!meal) return;
    router.push({ pathname: '/manual-search', params: { meal } });
  };

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-6 md:px-8">
        <Pressable
          accessibilityRole="button"
          className="mb-5 flex-row items-center gap-2 self-start"
          onPress={() => router.back()}
        >
          <ArrowLeft color={palette.muted} size={17} />
          <Text className="font-inter-medium text-sm text-muted dark:text-muted-dark">
            Back to meal verification
          </Text>
        </Pressable>

        <PageHeader
          eyebrow="QR VERIFICATION"
          title={validMeal ? `Scan for ${meal}` : 'Select a meal first'}
          description="Cards are checked against this device’s local conference records before a meal is redeemed."
        />

        {!validMeal ? (
          <Panel className="mt-6">
            <Text className="font-inter-medium text-sm text-danger">
              No valid meal was selected. Return to meal verification and choose a meal.
            </Text>
          </Panel>
        ) : !permission ? (
          <Panel className="mt-6">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Checking camera permission…
            </Text>
          </Panel>
        ) : !permission.granted ? (
          <Panel className="mt-6 items-center px-6 py-10">
            <QrCode color={palette.accent} size={27} />
            <Text className="mt-4 font-inter-semibold text-base text-ink dark:text-ink-dark">
              Camera access is needed to scan cards
            </Text>
            <Text className="mt-2 text-center font-inter text-sm leading-6 text-muted dark:text-muted-dark">
              You can allow camera access or find the participant manually.
            </Text>
            {permission.canAskAgain && (
              <Pressable
                accessibilityRole="button"
                className="mt-5 rounded-xl bg-navy px-5 py-3 dark:bg-accent"
                onPress={() => void requestPermission()}
              >
                <Text className="font-inter-semibold text-sm text-white">Allow camera</Text>
              </Pressable>
            )}
            {!permission.canAskAgain && (
              <Text className="mt-4 text-center font-inter text-xs leading-5 text-muted dark:text-muted-dark">
                Camera access is blocked. Enable it in your device settings, or use manual lookup.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              className="mt-4 rounded-lg px-4 py-2"
              onPress={openManualSearch}
            >
              <Text className="font-inter-semibold text-sm text-accent">Look up manually</Text>
            </Pressable>
          </Panel>
        ) : (
          <>
            <View className="relative mt-6 h-[420px] overflow-hidden rounded-2xl bg-black">
              <CameraView
                active={!result}
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                enableTorch={torchEnabled}
                facing="back"
                onBarcodeScanned={result ? undefined : handleBarcodeScanned}
                onMountError={(event) => setCameraError(event.message)}
                style={StyleSheet.absoluteFill}
              />
              {!result && (
                <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
                  <View className="h-56 w-56 rounded-3xl border-2 border-white/90" />
                  <Text className="mt-4 font-inter-medium text-sm text-white">
                    Align the participant QR code inside the frame
                  </Text>
                </View>
              )}
              {processing && (
                <View className="absolute inset-0 items-center justify-center bg-black/60">
                  <Text className="font-inter-semibold text-base text-white">Checking card…</Text>
                </View>
              )}
            </View>

            {cameraError && (
              <Text className="mt-3 font-inter-medium text-sm text-danger">{cameraError}</Text>
            )}

            <View className="mt-4 flex-row flex-wrap items-center justify-between gap-3">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ checked: torchEnabled }}
                className="h-11 flex-row items-center gap-2 rounded-xl bg-surface-2 px-4 dark:bg-surface-2-dark"
                onPress={() => setTorchEnabled((enabled) => !enabled)}
              >
                {torchEnabled ? (
                  <FlashlightOff color={palette.accent} size={17} />
                ) : (
                  <Flashlight color={palette.accent} size={17} />
                )}
                <Text className="font-inter-semibold text-sm text-accent">
                  {torchEnabled ? 'Torch on' : 'Torch off'}
                </Text>
              </Pressable>
            </View>

            <Modal
              animationType="fade"
              onRequestClose={resetScanner}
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
                      onPress={resetScanner}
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
                      onPress={resetScanner}
                    >
                      <Text className="font-inter-bold text-sm text-crimson">
                        Dismiss & scan next
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </Modal>
            <Pressable
              accessibilityRole="button"
              className="mt-4 self-center rounded-lg px-4 py-2"
              onPress={openManualSearch}
            >
              <Text className="font-inter-semibold text-sm text-accent">
                Look up a participant manually
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function VerificationFeedback({
  onDismiss,
  result,
}: {
  onDismiss: () => void;
  result: ScreenResult;
}) {
  const isApproved = result.approved;
  return (
    <Panel
      className={`mt-4 ${
        isApproved
          ? 'border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40'
          : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
      }`}
    >
      <View className="flex-row items-start gap-3">
        {isApproved ? (
          <Check color={palette.success} size={20} />
        ) : (
          <CircleX color={palette.danger} size={20} />
        )}
        <View className="flex-1">
          <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
            {isApproved ? 'Meal approved' : 'Meal not approved'}
          </Text>
          {isApproved ? (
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
      <Pressable
        accessibilityRole="button"
        className="mt-4 self-start rounded-lg bg-surface px-4 py-2 dark:bg-surface-dark"
        onPress={onDismiss}
      >
        <Text className="font-inter-semibold text-sm text-accent">
          {isApproved ? 'Scan next participant' : 'Dismiss and scan again'}
        </Text>
      </Pressable>
    </Panel>
  );
}

