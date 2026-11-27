import { useFocusEffect } from 'expo-router';
import { BarChart3, CheckCircle2, Printer, Share2, UsersRound, WalletCards } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { PageHeader, Panel, SectionTitle, StatCard } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import type { MealType } from '@/src/features/registrations/registration.schemas';
import {
  getConferenceReport,
  printConferenceReport,
  shareConferenceReportPdf,
  type ConferenceReport,
  type DailyMealBreakdownRow,
} from '@/src/features/reports/report.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; report: ConferenceReport }
  | { status: 'error'; message: string };

const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner'];
const mealShortLabel: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

export default function ReportsScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadReport = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      setScreenState({
        status: 'loaded',
        report: await getConferenceReport(auth.user.id),
      });
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load conference report.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadReport();
    }, [loadReport]),
  );

  const report = screenState.status === 'loaded' ? screenState.report : null;

  async function handlePrint() {
    if (!report || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await printConferenceReport(report);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not open print preview.');
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (!report || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await shareConferenceReportPdf(report);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not export report PDF.');
    } finally {
      setBusy(false);
    }
  }

  const dates = report
    ? Array.from(new Set(report.dailyBreakdown.map((row) => row.mealDate))).sort()
    : [];
  const mealMap = new Map<string, DailyMealBreakdownRow>();
  if (report) {
    for (const row of report.dailyBreakdown) {
      mealMap.set(`${row.mealDate}:${row.mealType}`, row);
    }
  }

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-7xl px-5 pb-10 pt-7 md:px-8 lg:px-10">
        <View className="flex-row flex-wrap items-start justify-between gap-4">
          <PageHeader
            eyebrow="REPORTS"
            title="Conference summary"
            description="Review meal service and payment status across this conference."
          />
          {report && (
            <View className="flex-row flex-wrap gap-2">
              <Pressable
                accessibilityRole="button"
                className="h-11 flex-row items-center gap-2 rounded-xl border border-border bg-surface px-4 active:opacity-80 dark:border-border-dark dark:bg-surface-dark"
                disabled={busy}
                onPress={() => void handlePrint()}
              >
                <Printer color={palette.accent} size={17} />
                <Text className="font-inter-semibold text-sm text-ink dark:text-ink-dark">Print</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                className="h-11 flex-row items-center gap-2 rounded-xl bg-accent px-4 active:opacity-80"
                disabled={busy}
                onPress={() => void handleShare()}
              >
                <Share2 color={palette.white} size={17} />
                <Text className="font-inter-semibold text-sm text-white">Share PDF</Text>
              </Pressable>
            </View>
          )}
        </View>

        {feedback && (
          <Text className="mt-4 font-inter-medium text-sm text-danger" accessibilityLiveRegion="polite">
            {feedback}
          </Text>
        )}

        {screenState.status === 'loading' && (
          <Panel className="mt-7">
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Loading report data…
            </Text>
          </Panel>
        )}

        {screenState.status === 'error' && (
          <Panel className="mt-7">
            <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
              onPress={() => void loadReport()}
            >
              <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
            </Pressable>
          </Panel>
        )}

        {report && (
          <>
            <View className="mt-7 flex-row flex-wrap gap-4">
              <StatCard
                accent="blue"
                icon={<UsersRound color={palette.accent} size={19} />}
                label="Active registrations"
                trend={report.conference ? report.conference.name : 'No active conference'}
                value={report.summary.participants.toLocaleString()}
              />
              <StatCard
                accent="softBlue"
                icon={<CheckCircle2 color={palette.accent} size={19} />}
                label="Meals served"
                trend={`${report.summary.mealsRemaining.toLocaleString()} remaining`}
                value={report.summary.mealsServed.toLocaleString()}
              />
              <StatCard
                accent="royal"
                icon={<WalletCards color={palette.navy} size={19} />}
                label="Collected (minor units)"
                trend={`${report.summary.paymentsOutstandingMinorUnits.toLocaleString()} outstanding`}
                value={report.summary.paymentsCollectedMinorUnits.toLocaleString()}
              />
              <StatCard
                accent="red"
                icon={<BarChart3 color={palette.crimson} size={19} />}
                label="Paid or waived"
                trend="Registration completion"
                value={`${report.summary.paymentCompletionPercent}%`}
              />
            </View>

            <View className="mt-6 flex-col gap-6 lg:flex-row">
              <Panel className="flex-1">
                <SectionTitle
                  subtitle="Served / entitled per date and meal"
                  title="Meal service matrix"
                />
                {dates.length === 0 ? (
                  <Text className="mt-5 font-inter text-sm text-muted dark:text-muted-dark">
                    No meal entitlements have been recorded yet.
                  </Text>
                ) : (
                  <View className="mt-5 gap-2">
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
                          const row = mealMap.get(`${date}:${meal}`);
                          if (!row || row.entitled === 0) {
                            return (
                              <View key={meal} className="flex-1 items-center py-1.5">
                                <Text className="font-inter text-xs text-muted dark:text-muted-dark">
                                  —
                                </Text>
                              </View>
                            );
                          }
                          const allServed = row.served >= row.entitled;
                          return (
                            <View
                              key={meal}
                              className={`flex-1 items-center rounded-lg py-1.5 ${
                                allServed
                                  ? 'bg-accent'
                                  : 'border border-blue-200 bg-surface dark:border-border-dark dark:bg-surface-dark'
                              }`}
                            >
                              <Text
                                className={`font-inter-semibold text-xs ${
                                  allServed ? 'text-white' : 'text-accent'
                                }`}
                              >
                                {row.served} / {row.entitled}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                )}
              </Panel>

              <Panel className="w-full lg:max-w-sm">
                <SectionTitle
                  subtitle="Active registrations by status"
                  title="Payment status"
                />
                <View className="mt-5 flex-row flex-wrap gap-3">
                  <StatusTile label="Paid" count={report.paymentBreakdown.paid} tone="blue" />
                  <StatusTile label="Waived" count={report.paymentBreakdown.waived} tone="blue" />
                  <StatusTile label="Partial" count={report.paymentBreakdown.partial} tone="red" />
                  <StatusTile label="Pending" count={report.paymentBreakdown.pending} tone="red" />
                </View>
              </Panel>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function StatusTile({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: 'blue' | 'red';
}) {
  return (
    <View className="min-w-[45%] flex-1 rounded-xl bg-surface-2 p-4 dark:bg-surface-2-dark">
      <Text className="font-inter text-xs text-muted dark:text-muted-dark">{label}</Text>
      <Text
        className={`mt-1.5 font-inter-bold text-2xl ${
          tone === 'blue' ? 'text-accent' : 'text-crimson'
        }`}
      >
        {count}
      </Text>
    </View>
  );
}

function formatShortDate(isoDate: string) {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
