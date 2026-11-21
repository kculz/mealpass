import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, CreditCard, QrCode, Utensils } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import {
  getRegistrationDetail,
  type RegistrationDetail,
} from '@/src/features/registrations/registration.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; registration: RegistrationDetail }
  | { status: 'error'; message: string };

const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner'];
const mealShortLabel: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

export default function RegistrationDetailsScreen() {
  const { registrationId: rawId } = useLocalSearchParams<{ registrationId?: string }>();
  const registrationId = Number(rawId);
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });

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
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load registration details.',
      });
    }
  }, [auth, registrationId]);

  useFocusEffect(
    useCallback(() => {
      void loadRegistration();
    }, [loadRegistration]),
  );

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-6xl px-5 pb-10 pt-6 md:px-8">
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
        {screenState.status === 'loading' && (
          <Panel>
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading participant details…
            </Text>
          </Panel>
        )}
        {screenState.status === 'error' && (
          <Panel>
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
          <RegistrationDetailContent registration={screenState.registration} />
        )}
      </View>
    </ScrollView>
  );
}

function RegistrationDetailContent({ registration }: { registration: RegistrationDetail }) {
  const canViewCard =
    registration.registrationStatus === 'active' && registration.conferenceStatus === 'active';
  const servedCount = registration.entitlements.filter((e) => e.served).length;
  const totalEntitlements = registration.entitlements.length;

  const dates = Array.from(new Set(registration.entitlements.map((e) => e.date))).sort();
  const entitlementMap = new Map<string, boolean>();
  for (const item of registration.entitlements) {
    entitlementMap.set(`${item.date}:${item.meal}`, item.served);
  }

  return (
    <>
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <PageHeader
          eyebrow={registration.registrationNumber}
          title={registration.participantName}
          description={`${registration.conferenceName} · ${registration.packageName}`}
        />
        <View className="flex-row flex-wrap gap-2">
          {canViewCard && (
            <Pressable
              accessibilityRole="button"
              className="h-11 flex-row items-center gap-2 rounded-xl bg-accent px-4 active:opacity-80"
              onPress={() =>
                router.push({
                  pathname: '/cards/[registrationId]',
                  params: { registrationId: String(registration.id) },
                })
              }
            >
              <QrCode color={palette.white} size={17} />
              <Text className="font-inter-semibold text-sm text-white">Meal card</Text>
            </Pressable>
          )}
          {registration.balanceMinorUnits > 0 && (
            <Pressable
              accessibilityRole="button"
              className="h-11 flex-row items-center gap-2 rounded-xl bg-crimson px-4 active:opacity-80"
              onPress={() =>
                router.push({
                  pathname: '/payments/record',
                  params: { registrationId: String(registration.id) },
                })
              }
            >
              <CreditCard color={palette.white} size={17} />
              <Text className="font-inter-semibold text-sm text-white">Record payment</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View className="mt-6 flex-row flex-wrap gap-3">
        <MetricTile
          label="Status"
          value={registration.paymentStatus}
          sub={`${registration.registrationStatus} registration`}
          tone={registration.balanceMinorUnits > 0 ? 'red' : 'blue'}
        />
        <MetricTile
          label="Package price"
          value={registration.priceMinorUnits.toLocaleString()}
          sub="minor units"
        />
        <MetricTile
          label="Paid"
          value={registration.paidMinorUnits.toLocaleString()}
          sub="minor units"
          tone="blue"
        />
        <MetricTile
          label="Balance due"
          value={registration.balanceMinorUnits.toLocaleString()}
          sub="minor units"
          tone={registration.balanceMinorUnits > 0 ? 'red' : 'blue'}
        />
      </View>

      <View className="mt-6 flex-col gap-5 lg:flex-row">
        <Panel className="flex-1">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Utensils color={palette.accent} size={18} />
              <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                Meal entitlements
              </Text>
            </View>
            <View className="rounded-full bg-surface-2 px-3 py-1 dark:bg-surface-2-dark">
              <Text className="font-inter-semibold text-xs text-accent">
                {servedCount} / {totalEntitlements} served
              </Text>
            </View>
          </View>

          {dates.length === 0 ? (
            <Text className="mt-4 font-inter text-sm text-muted dark:text-muted-dark">
              No meal entitlements found.
            </Text>
          ) : (
            <View className="mt-4 gap-2">
              <View className="flex-row items-center gap-2 px-2 pb-1">
                <Text className="w-20 font-inter-semibold text-[11px] uppercase tracking-wider text-muted dark:text-muted-dark">
                  Date
                </Text>
                {mealOrder.map((meal) => (
                  <Text
                    key={meal}
                    className="flex-1 text-center font-inter-semibold text-[11px] uppercase tracking-wider text-muted dark:text-muted-dark"
                  >
                    {mealShortLabel[meal]}
                  </Text>
                ))}
              </View>

              {dates.map((date) => (
                <View
                  key={date}
                  className="flex-row items-center gap-2 rounded-xl bg-surface-2 px-2 py-2.5 dark:bg-surface-2-dark"
                >
                  <Text className="w-20 font-inter-semibold text-xs text-ink dark:text-ink-dark">
                    {formatShortDate(date)}
                  </Text>
                  {mealOrder.map((meal) => {
                    const key = `${date}:${meal}`;
                    const hasEntitlement = entitlementMap.has(key);
                    const served = entitlementMap.get(key) === true;

                    if (!hasEntitlement) {
                      return (
                        <View key={meal} className="flex-1 items-center py-1.5">
                          <Text className="font-inter text-xs text-muted dark:text-muted-dark">—</Text>
                        </View>
                      );
                    }

                    return (
                      <View
                        key={meal}
                        className={`flex-1 flex-row items-center justify-center gap-1 rounded-lg py-1.5 ${
                          served
                            ? 'bg-accent'
                            : 'border border-blue-200 bg-surface dark:border-border-dark dark:bg-surface-dark'
                        }`}
                      >
                        {served && <Check color={palette.white} size={12} />}
                        <Text
                          className={`font-inter-semibold text-[11px] ${
                            served ? 'text-white' : 'text-accent'
                          }`}
                        >
                          {served ? 'Served' : 'Ready'}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          )}
        </Panel>

        <View className="w-full gap-5 lg:max-w-sm">
          <Panel>
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              Profile
            </Text>
            <View className="mt-4 flex-row flex-wrap gap-3">
              <ProfileCell label="Phone" value={registration.phone || '—'} />
              <ProfileCell label="Email" value={registration.email || '—'} />
              <ProfileCell label="Organisation" value={registration.organisation || '—'} />
              <ProfileCell
                label="Registered"
                value={new Date(registration.createdAt).toLocaleDateString()}
              />
            </View>
          </Panel>

          <Panel>
            <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
              Payments
            </Text>
            {registration.payments.length === 0 ? (
              <Text className="mt-3 font-inter text-sm text-muted dark:text-muted-dark">
                No payments recorded yet.
              </Text>
            ) : (
              <View className="mt-3 gap-2">
                {registration.payments.map((payment) => (
                  <View
                    key={payment.id}
                    className="flex-row items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2.5 dark:bg-surface-2-dark"
                  >
                    <View className="min-w-0 flex-1">
                      <Text className="font-inter-medium text-sm text-ink dark:text-ink-dark">
                        {payment.method}
                      </Text>
                      <Text className="mt-0.5 font-inter text-xs text-muted dark:text-muted-dark">
                        {new Date(payment.paidAt).toLocaleDateString()}
                        {payment.reference ? ` · ${payment.reference}` : ''}
                      </Text>
                    </View>
                    <Text className="font-inter-bold text-sm text-accent">
                      {payment.amountMinorUnits.toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </Panel>
        </View>
      </View>
    </>
  );
}

function MetricTile({
  label,
  sub,
  tone = 'neutral',
  value,
}: {
  label: string;
  sub: string;
  tone?: 'blue' | 'red' | 'neutral';
  value: string;
}) {
  const valueColor =
    tone === 'red'
      ? 'text-crimson'
      : tone === 'blue'
        ? 'text-accent'
        : 'text-ink dark:text-ink-dark';

  return (
    <Panel className="min-w-[140px] flex-1 p-4">
      <Text className="font-inter-medium text-xs text-muted dark:text-muted-dark">{label}</Text>
      <Text className={`mt-1.5 font-inter-bold text-xl capitalize ${valueColor}`}>{value}</Text>
      <Text className="mt-0.5 font-inter text-[11px] capitalize text-muted dark:text-muted-dark">
        {sub}
      </Text>
    </Panel>
  );
}

function ProfileCell({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[45%] flex-1 rounded-xl bg-surface-2 p-3 dark:bg-surface-2-dark">
      <Text className="font-inter text-[11px] text-muted dark:text-muted-dark">{label}</Text>
      <Text className="mt-1 font-inter-medium text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function formatShortDate(isoDate: string) {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
