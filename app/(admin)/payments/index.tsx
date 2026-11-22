import { router, useFocusEffect } from 'expo-router';
import { CreditCard, WalletCards } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  listPaymentOverview,
  type PaymentOverviewItem,
} from '@/src/features/payments/payment.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; rows: PaymentOverviewItem[] }
  | { status: 'error'; message: string };

export default function PaymentsScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });

  const loadPayments = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      setScreenState({ status: 'loaded', rows: await listPaymentOverview(auth.user.id) });
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load payment balances.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadPayments();
    }, [loadPayments]),
  );

  const totalOutstanding =
    screenState.status === 'loaded'
      ? screenState.rows.reduce((total, row) => total + row.balanceMinorUnits, 0)
      : 0;

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-7xl px-5 pb-10 pt-7 md:px-8 lg:px-10">
        <PageHeader
          title="Payments"
          description="Review registration balances and payment history."
        />
        {screenState.status === 'loaded' && (
          <Panel className="mt-6 flex-row items-center gap-4">
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/50">
              <WalletCards color={palette.crimson} size={20} />
            </View>
            <View>
              <Text className="font-inter text-xs text-muted dark:text-muted-dark">
                Outstanding balance · minor units
              </Text>
              <Text className="mt-1 font-inter-bold text-xl text-ink dark:text-ink-dark">
                {totalOutstanding.toLocaleString()}
              </Text>
            </View>
          </Panel>
        )}

        <View className="mt-5 gap-3">
          {screenState.status === 'loading' && (
            <Panel>
              <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                Loading payment balances…
              </Text>
            </Panel>
          )}
          {screenState.status === 'error' && (
            <Panel>
              <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
              <Pressable
                accessibilityRole="button"
                className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
                onPress={() => void loadPayments()}
              >
                <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
              </Pressable>
            </Panel>
          )}
          {screenState.status === 'loaded' &&
            (screenState.rows.length === 0 ? (
              <Panel className="items-center px-6 py-12">
                <CreditCard color={palette.accent} size={25} />
                <Text className="mt-4 font-inter-semibold text-base text-ink dark:text-ink-dark">
                  No registrations to show
                </Text>
                <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
                  Participant balances appear here after registration.
                </Text>
              </Panel>
            ) : (
              screenState.rows.map((row) => (
                <PaymentRow key={row.registrationId} payment={row} />
              ))
            ))}
        </View>
      </View>
    </ScrollView>
  );
}

function PaymentRow({ payment }: { payment: PaymentOverviewItem }) {
  const isOutstanding = payment.balanceMinorUnits > 0;
  return (
    <Panel className="flex-row flex-wrap items-center justify-between gap-4">
      <Pressable
        accessibilityRole="button"
        className="min-w-[220px] flex-1"
        onPress={() =>
          router.push({
            pathname: '/participants/[registrationId]',
            params: { registrationId: String(payment.registrationId) },
          })
        }
      >
        <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
          {payment.participantName}
        </Text>
        <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
          {payment.registrationNumber} · {payment.packageName} · {payment.paymentStatus}
        </Text>
        <Text className="mt-2 font-inter text-xs text-muted dark:text-muted-dark">
          Paid {payment.paidMinorUnits.toLocaleString()} / {payment.priceMinorUnits.toLocaleString()} minor units
        </Text>
      </Pressable>
      <View className="items-end gap-2">
        <Text
          className={`font-inter-semibold text-sm ${
            isOutstanding ? 'text-crimson' : 'text-accent'
          }`}
        >
          {isOutstanding
            ? `${payment.balanceMinorUnits.toLocaleString()} outstanding`
            : payment.paymentStatus === 'waived'
              ? 'Waived'
              : 'Settled'}
        </Text>
        {isOutstanding && (
          <Pressable
            accessibilityRole="button"
            className="rounded-lg bg-surface-2 px-3 py-2 dark:bg-surface-2-dark"
            onPress={() =>
              router.push({
                pathname: '/payments/record',
                params: { registrationId: String(payment.registrationId) },
              })
            }
          >
            <Text className="font-inter-semibold text-xs text-accent">Record payment</Text>
          </Pressable>
        )}
      </View>
    </Panel>
  );
}
