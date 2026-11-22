import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Save } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PaymentMethodDropdown } from '@/src/components/PaymentMethodDropdown';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  getRegistrationDetail,
  type RegistrationDetail,
} from '@/src/features/registrations/registration.service';
import { recordPayment } from '@/src/features/payments/payment.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; registration: RegistrationDetail }
  | { status: 'error'; message: string };

export default function RecordPaymentScreen() {
  const { registrationId: rawId } = useLocalSearchParams<{ registrationId?: string }>();
  const registrationId = Number(rawId);
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const loadRegistration = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      const registration = await getRegistrationDetail(auth.user.id, registrationId);
      setScreenState(
        registration
          ? { status: 'loaded', registration }
          : { status: 'error', message: 'Registration not found.' },
      );
    } catch (cause) {
      setScreenState({
        status: 'error',
        message: cause instanceof Error ? cause.message : 'Could not load registration details.',
      });
    }
  }, [auth, registrationId]);

  useEffect(() => {
    void loadRegistration();
  }, [loadRegistration]);

  async function submitPayment() {
    if (auth.status !== 'signed-in') return;
    setSaving(true);
    setError(null);
    try {
      await recordPayment(auth.user.id, registrationId, {
        amountMinorUnits: amount.trim() ? Number(amount) : Number.NaN,
        method,
        reference,
        notes,
      });
      setSaved(true);
      await loadRegistration();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record payment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-3xl px-5 pb-10 pt-6 md:px-8">
        <Pressable
          accessibilityRole="button"
          className="mb-5 flex-row items-center gap-2 self-start"
          onPress={() => router.back()}
        >
          <ArrowLeft color={palette.muted} size={17} />
          <Text className="font-inter-medium text-sm text-muted dark:text-muted-dark">
            Back
          </Text>
        </Pressable>
        <PageHeader
          eyebrow="PAYMENT ENTRY"
          title="Record a payment"
          description="Payments are added to the registration history and update the remaining balance."
        />
        {screenState.status === 'loading' && (
          <Panel className="mt-6">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading registration…
            </Text>
          </Panel>
        )}
        {screenState.status === 'error' && (
          <Panel className="mt-6">
            <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
              onPress={() => void loadRegistration()}
            >
              <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
            </Pressable>
          </Panel>
        )}
        {screenState.status === 'loaded' && (
          <View className="mt-6 gap-5">
            <Panel>
              <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                {screenState.registration.participantName}
              </Text>
              <Text className="mt-1 font-inter text-sm text-muted dark:text-muted-dark">
                {screenState.registration.registrationNumber} · {screenState.registration.packageName}
              </Text>
              <View className="mt-4 flex-row flex-wrap gap-6">
                <Balance label="Package price" amount={screenState.registration.priceMinorUnits} />
                <Balance label="Paid so far" amount={screenState.registration.paidMinorUnits} />
                <Balance label="Balance due" amount={screenState.registration.balanceMinorUnits} />
              </View>
            </Panel>

            {screenState.registration.balanceMinorUnits > 0 ? (
              <Panel>
                <View className="gap-4">
                  <Field
                    keyboardType="number-pad"
                    label={`Amount (up to ${screenState.registration.balanceMinorUnits.toLocaleString()} minor units)`}
                    onChangeText={setAmount}
                    value={amount}
                  />
                  <PaymentMethodDropdown onChange={setMethod} value={method} />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showOptional }}
                    className="flex-row items-center justify-between rounded-xl border border-border bg-canvas px-4 py-3 active:opacity-80 dark:border-border-dark dark:bg-canvas-dark"
                    onPress={() => setShowOptional((current) => !current)}
                  >
                    <Text className="font-inter-medium text-xs text-accent">
                      Optional details (Reference, Notes)
                    </Text>
                    {showOptional ? (
                      <ChevronUp color={palette.accent} size={16} />
                    ) : (
                      <ChevronDown color={palette.accent} size={16} />
                    )}
                  </Pressable>
                  {showOptional && (
                    <View className="gap-4">
                      <Field label="Reference (optional)" onChangeText={setReference} value={reference} />
                      <Field label="Notes (optional)" onChangeText={setNotes} value={notes} />
                    </View>
                  )}
                </View>
              </Panel>
            ) : (
              <Panel>
                <Text className="font-inter-medium text-sm text-accent">
                  {screenState.registration.paymentStatus === 'waived'
                    ? 'This registration is waived.'
                    : 'This registration is fully paid.'}
                </Text>
              </Panel>
            )}

            {saved && (
              <View className="flex-row items-center gap-2">
                <Check color={palette.accent} size={17} />
                <Text className="font-inter-medium text-sm text-accent">
                  Payment recorded.
                </Text>
              </View>
            )}
            {error && (
              <Text accessibilityLiveRegion="polite" className="font-inter-medium text-sm text-danger">
                {error}
              </Text>
            )}
            {screenState.registration.balanceMinorUnits > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: saving }}
                className={`h-12 flex-row items-center justify-center gap-2 rounded-xl bg-navy dark:bg-accent ${
                  saving ? 'opacity-60' : 'active:opacity-80'
                }`}
                disabled={saving}
                onPress={() => void submitPayment()}
              >
                <Save color={palette.white} size={17} />
                <Text className="font-inter-semibold text-sm text-white">
                  {saving ? 'Saving…' : 'Save payment'}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
}

function Balance({ amount, label }: { amount: number; label: string }) {
  return (
    <View>
      <Text className="font-inter text-xs text-muted dark:text-muted-dark">{label}</Text>
      <Text className="mt-1 font-inter-semibold text-sm text-ink dark:text-ink-dark">
        {amount.toLocaleString()} minor units
      </Text>
    </View>
  );
}

function Field({
  keyboardType = 'default',
  label,
  onChangeText,
  value,
}: {
  keyboardType?: 'default' | 'number-pad';
  label: string;
  onChangeText: (value: string) => void;
  value: string;
}) {
  return (
    <View>
      <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
      <TextInput
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        value={value}
        className="h-12 rounded-xl border border-border bg-surface px-4 font-inter text-sm text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
      />
    </View>
  );
}
