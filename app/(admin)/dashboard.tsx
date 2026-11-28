import {
  ArrowUpRight,
  BookUser,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Plus,
  QrCode,
  ScanLine,
  UsersRound,
  WalletCards,
} from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { PageHeader, Panel, SectionTitle, StatCard } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  getActiveConference,
  getDashboardSummary,
  type ActiveConference,
  type DashboardSummary,
} from '@/src/features/registrations/registration.service';
import { palette } from '@/src/theme/colors';

type DashboardData = {
  conference: ActiveConference | null;
  summary: DashboardSummary;
};

type DashboardState =
  | { status: 'loading' }
  | { status: 'loaded'; data: DashboardData }
  | { status: 'error'; message: string };

const mealLabels = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
} as const;

export default function DashboardScreen() {
  const { state: auth } = useAuth();
  const [dashboard, setDashboard] = useState<DashboardState>({ status: 'loading' });

  const loadDashboard = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setDashboard({ status: 'loading' });
    try {
      const [conference, summary] = await Promise.all([
        getActiveConference(auth.user.id),
        getDashboardSummary(auth.user.id),
      ]);
      setDashboard({ status: 'loaded', data: { conference, summary } });
    } catch (error) {
      setDashboard({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load dashboard data.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard]),
  );

  const data = dashboard.status === 'loaded' ? dashboard.data : null;
  const today = new Date();
  const greeting =
    today.getHours() < 12 ? 'Good morning' : today.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const displayName = auth.status === 'signed-in' ? auth.user.displayName.split(' ')[0] : 'there';

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-7xl px-5 pb-10 pt-7 md:px-8 lg:px-10">
        <PageHeader
          eyebrow={today
            .toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })
            .toUpperCase()}
          title={`${greeting}, ${displayName}`}
          description="Conference overview and quick actions."
        />

        {dashboard.status === 'loading' && (
          <Panel className="mt-6">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading conference data…
            </Text>
          </Panel>
        )}
        {dashboard.status === 'error' && (
          <Panel className="mt-6">
            <Text className="font-inter-medium text-sm text-crimson dark:text-red-400">
              {dashboard.message}
            </Text>
            <Pressable
              accessibilityRole="button"
              className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
              onPress={() => void loadDashboard()}
            >
              <Text className="font-inter-semibold text-sm text-sky-700 dark:text-sky-300">
                Try again
              </Text>
            </Pressable>
          </Panel>
        )}

        {data && (
          <>
            <View className="mt-6 overflow-hidden rounded-2xl bg-navy p-5 dark:border dark:border-border-dark dark:bg-surface-dark md:p-6">
              <View className="flex-row flex-wrap items-center justify-between gap-4">
                <View className="min-w-[220px] flex-1">
                  <View className="flex-row items-center gap-2">
                    <View
                      className={`h-2.5 w-2.5 rounded-full ${
                        data.conference ? 'bg-white' : 'bg-crimson'
                      }`}
                    />
                    <Text className="font-inter-semibold text-[11px] tracking-wider text-sky-100">
                      {data.conference ? 'ACTIVE CONFERENCE' : 'NO ACTIVE CONFERENCE'}
                    </Text>
                  </View>
                  <Text className="mt-2 font-inter-bold text-xl text-white md:text-2xl">
                    {data.conference?.name ?? 'Set up your conference'}
                  </Text>
                  {data.conference && (
                    <View className="mt-2 flex-row flex-wrap items-center gap-x-4 gap-y-1">
                      <EventDetail icon={<CalendarDays color={palette.onNavy} size={14} />}>
                        {formatConferenceDates(data.conference.startDate, data.conference.endDate)}
                      </EventDetail>
                      <EventDetail icon={<Clock3 color={palette.onNavy} size={14} />}>
                        {data.conference.meals.map((meal) => mealLabels[meal]).join(' · ') ||
                          'No meals enabled'}
                      </EventDetail>
                    </View>
                  )}
                </View>

                <Pressable
                  accessibilityRole="button"
                  className={`flex-row items-center gap-2 rounded-xl px-4 py-3 active:opacity-80 ${
                    data.conference ? 'bg-white/20' : 'bg-crimson'
                  }`}
                  onPress={() => router.push(data.conference ? '/conference' : '/conference/new')}
                >
                  <Text className="font-inter-semibold text-xs text-white">
                    {data.conference ? 'Conference settings' : 'Create conference'}
                  </Text>
                  <ArrowUpRight color={palette.white} size={15} />
                </Pressable>
              </View>
            </View>

            <View className="mt-5 flex-row flex-wrap gap-3">
              <StatCard
                accent="blue"
                icon={<UsersRound color={palette.accent} size={18} />}
                label="Participants"
                trend="Active registrations"
                value={data.summary.participants.toLocaleString()}
              />
              <StatCard
                accent="softBlue"
                icon={<WalletCards color={palette.accent} size={18} />}
                label="Collected (minor)"
                trend={`${data.summary.paymentsOutstandingMinorUnits.toLocaleString()} outstanding`}
                value={data.summary.paymentsCollectedMinorUnits.toLocaleString()}
              />
              <StatCard
                accent="red"
                icon={<WalletCards color={palette.crimson} size={18} />}
                label="Paid or waived"
                trend="Registration completion"
                value={`${data.summary.paymentCompletionPercent}%`}
              />
              <StatCard
                accent="royal"
                icon={<CheckCircle2 color={palette.accent} size={18} />}
                label="Meals served"
                trend={`${data.summary.mealsRemaining.toLocaleString()} remaining`}
                value={data.summary.mealsServed.toLocaleString()}
              />
            </View>

            <View className="mt-5 flex-col gap-5 lg:flex-row">
              <Panel className="flex-1">
                <SectionTitle
                  action={
                    <Pressable onPress={() => router.push('/reports')}>
                      <Text className="font-inter-semibold text-sm text-sky-700 dark:text-sky-300">
                        View reports
                      </Text>
                    </Pressable>
                  }
                  subtitle="Entitlements vs redeemed meals"
                  title="Meal service"
                />
                <View className="mt-4 gap-4">
                  {data.conference?.meals.length ? (
                    data.conference.meals.map((meal) => (
                      <MealProgress
                        key={meal}
                        label={mealLabels[meal]}
                        served={data.summary.meals[meal].served}
                        total={data.summary.meals[meal].entitled}
                      />
                    ))
                  ) : (
                    <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                      No meal entitlements have been created.
                    </Text>
                  )}
                </View>
              </Panel>

              <Panel className="w-full lg:max-w-md">
                <SectionTitle subtitle="Jump straight to a task" title="Quick actions" />
                <View className="mt-4 flex-row flex-wrap gap-3">
                  <QuickTile
                    icon={<Plus color={palette.white} size={18} />}
                    label="Register"
                    primary
                    onPress={() => router.push('/participants/register')}
                  />
                  <QuickTile
                    icon={<ScanLine color={palette.accent} size={18} />}
                    label="Verify meal"
                    onPress={() => router.push('/verification')}
                  />
                  <QuickTile
                    icon={<QrCode color={palette.accent} size={18} />}
                    label="Meal cards"
                    onPress={() => router.push('/cards')}
                  />
                  <QuickTile
                    icon={<BookUser color={palette.crimson} size={18} />}
                    label="Attendants"
                    onPress={() => router.push('/attendants')}
                  />
                </View>
              </Panel>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function formatConferenceDates(startDate: string, endDate: string) {
  const format = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  return `${format(startDate)} – ${format(endDate)}`;
}

function EventDetail({ children, icon }: { children: string; icon: React.ReactNode }) {
  return (
    <View className="flex-row items-center gap-1.5">
      {icon}
      <Text className="font-inter text-xs text-sky-50">{children}</Text>
    </View>
  );
}

function MealProgress({ label, served, total }: { label: string; served: number; total: number }) {
  const progress = total === 0 ? 0 : Math.min((served / total) * 100, 100);
  return (
    <View>
      <View className="mb-1.5 flex-row items-center justify-between">
        <Text className="font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
        <Text className="font-inter-semibold text-xs text-sky-700 dark:text-sky-300">
          {served.toLocaleString()} / {total.toLocaleString()}
        </Text>
      </View>
      <View className="h-2.5 overflow-hidden rounded-full bg-surface-2 dark:bg-surface-2-dark">
        <View className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
      </View>
    </View>
  );
}

function QuickTile({
  icon,
  label,
  onPress,
  primary = false,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      className={`min-w-[45%] flex-1 flex-row items-center gap-3 rounded-xl p-3.5 active:opacity-80 ${
        primary ? 'bg-accent' : 'bg-surface-2 dark:bg-surface-2-dark'
      }`}
      onPress={onPress}
    >
      <View
        className={`h-9 w-9 items-center justify-center rounded-lg ${
          primary ? 'bg-white/20' : 'bg-surface dark:bg-surface-dark'
        }`}
      >
        {icon}
      </View>
      <Text
        className={`font-inter-semibold text-xs ${
          primary ? 'text-white' : 'text-ink dark:text-ink-dark'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
