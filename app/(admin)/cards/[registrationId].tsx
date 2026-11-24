import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, Printer, RefreshCw, Share2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  createCardQrSvg,
  getActiveCard,
  getCardGreeting,
  replaceLostCard,
  type CardRecord,
} from '@/src/features/cards/card.service';
import { printCards, shareCardsAsPdf } from '@/src/features/cards/card-export.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; card: CardRecord; svg: string; greeting: string }
  | { status: 'error'; message: string };

export default function CardPreviewScreen() {
  const { registrationId: rawId } = useLocalSearchParams<{ registrationId?: string }>();
  const registrationId = Number(rawId);
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const [confirmReplacement, setConfirmReplacement] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadCard = useCallback(async () => {
    if (auth.status !== 'signed-in') return false;
    setScreenState({ status: 'loading' });
    try {
      const card = await getActiveCard(auth.user.id, registrationId);
      if (!card) {
        setScreenState({ status: 'error', message: 'No active card exists for this registration.' });
        return false;
      }
      const [svg, greeting] = await Promise.all([
        createCardQrSvg(card.cardId),
        getCardGreeting(),
      ]);
      setScreenState({ status: 'loaded', card, svg, greeting });
      return true;
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load the participant card.',
      });
      return false;
    }
  }, [auth, registrationId]);

  useFocusEffect(
    useCallback(() => {
      void loadCard();
    }, [loadCard]),
  );

  async function runCardAction(action: 'print' | 'share') {
    if (screenState.status !== 'loaded') return;
    setBusy(true);
    setFeedback(null);
    try {
      if (action === 'print') await printCards([screenState.card]);
      else await shareCardsAsPdf([screenState.card]);
      setFeedback(action === 'print' ? 'Card sent to print.' : 'Card PDF shared.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : `Could not ${action} the card.`);
    } finally {
      setBusy(false);
    }
  }

  async function replaceCard() {
    if (auth.status !== 'signed-in') return;
    setBusy(true);
    setFeedback(null);
    try {
      await replaceLostCard(auth.user.id, registrationId);
      setConfirmReplacement(false);
      const refreshed = await loadCard();
      setFeedback(
        refreshed
          ? 'Card replaced. The previous QR ID is now invalid.'
          : 'Card replaced, but the new preview could not be loaded. Please retry.',
      );
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not replace the card.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-6 md:px-8">
        <Pressable
          accessibilityRole="button"
          className="mb-5 flex-row items-center gap-2 self-start"
          onPress={() => router.back()}
        >
          <ArrowLeft color={palette.muted} size={17} />
          <Text className="font-inter-medium text-sm text-muted dark:text-muted-dark">Back</Text>
        </Pressable>

        {screenState.status === 'loading' && (
          <Panel>
            <Text className="font-inter text-sm text-muted dark:text-muted-dark">
              Generating secure card preview…
            </Text>
          </Panel>
        )}
        {screenState.status === 'error' && (
          <Panel>
            <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
              onPress={() => void loadCard()}
            >
              <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
            </Pressable>
          </Panel>
        )}
        {screenState.status === 'loaded' && (
          <>
            <PageHeader
              eyebrow={screenState.card.registrationNumber}
              title="Participant card"
              description="The QR code contains only a versioned random card ID—not participant details or meal entitlements."
            />
            <Panel className="mt-6 overflow-hidden border-2 border-navy p-0 dark:border-accent">
              <View className="flex-row items-center justify-between gap-2 border-b-2 border-navy bg-surface-2 px-5 py-3 dark:border-accent dark:bg-surface-2-dark">
                <Text
                  className="flex-1 font-inter-bold text-xs uppercase tracking-[0.8px] text-ink dark:text-ink-dark"
                  numberOfLines={1}
                >
                  {screenState.card.conferenceName}
                </Text>
                <View className="rounded-full border border-crimson bg-surface px-3 py-0.5 dark:bg-surface-dark">
                  <Text className="font-inter-bold text-[10px] tracking-[1px] text-crimson">
                    MEALPASS
                  </Text>
                </View>
              </View>
              <View className="relative flex-row items-center justify-between gap-4 bg-surface p-5 dark:bg-surface-dark">
                <View
                  className="absolute inset-0 items-center justify-center px-6"
                  pointerEvents="none"
                >
                  <Text
                    className="text-center font-inter-bold text-sm uppercase tracking-[1.2px] text-ink/10 dark:text-white/10"
                    style={{ transform: [{ rotate: '-14deg' }] }}
                  >
                    Evangelical Assemblies of Christ
                  </Text>
                </View>
                <View className="min-w-0 flex-1 justify-between">
                  <View className="gap-1">
                    <CardDetailRow label="Package" value={screenState.card.packageName} bold />
                    <CardDetailRow label="Name" value={screenState.card.participantName} bold />
                    <CardDetailRow
                      label="Phone"
                      value={screenState.card.participantPhone?.trim() || '—'}
                    />
                    <CardDetailRow
                      label="Card Number"
                      value={screenState.card.registrationNumber}
                      bold
                    />
                    <CardDetailRow
                      label="Dates"
                      value={`${screenState.card.conferenceStartDate} – ${screenState.card.conferenceEndDate}`}
                    />
                  </View>
                  <View className="mt-4 flex-row items-baseline justify-between gap-2 border-t border-border pt-2.5 dark:border-border-dark">
                    <Text className="flex-1 font-inter-semibold text-xs text-navy dark:text-ink-dark" numberOfLines={1}>
                      {screenState.greeting}
                    </Text>
                    <Text className="font-inter text-[10px] text-muted dark:text-muted-dark">
                      Powered by Posfac
                    </Text>
                  </View>
                </View>
                <View className="shrink-0 rounded-xl border-2 border-navy bg-white p-2 dark:border-accent">
                  <SvgXml xml={screenState.svg} width={116} height={116} />
                </View>
              </View>
            </Panel>

            <View className="mt-4 flex-row flex-wrap gap-3">
              <CardAction
                disabled={busy}
                icon={<Printer color={palette.white} size={17} />}
                label="Print card"
                onPress={() => void runCardAction('print')}
                primary
              />
              <CardAction
                disabled={busy}
                icon={<Share2 color={palette.accent} size={17} />}
                label="Share PDF"
                onPress={() => void runCardAction('share')}
              />
              <CardAction
                disabled={busy}
                icon={<RefreshCw color={palette.accent} size={16} />}
                label="Replace lost card"
                onPress={() => setConfirmReplacement(true)}
              />
            </View>

            {confirmReplacement && (
              <Panel className="mt-4 border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40">
                <Text className="font-inter-semibold text-sm text-red-900 dark:text-red-100">
                  Replace this card?
                </Text>
                <Text className="mt-2 font-inter text-xs leading-5 text-red-900 dark:text-red-100">
                  The current QR ID will be invalidated immediately. Print or share a new card for
                  the participant.
                </Text>
                <View className="mt-4 flex-row flex-wrap gap-3">
                  <Pressable
                    accessibilityRole="button"
                    className="rounded-lg bg-surface px-4 py-2 dark:bg-surface-dark"
                    disabled={busy}
                    onPress={() => setConfirmReplacement(false)}
                  >
                    <Text className="font-inter-semibold text-xs text-muted dark:text-muted-dark">
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    className="rounded-lg bg-crimson px-4 py-2"
                    disabled={busy}
                    onPress={() => void replaceCard()}
                  >
                    <Text className="font-inter-semibold text-xs text-white">
                      {busy ? 'Replacing…' : 'Invalidate and replace'}
                    </Text>
                  </Pressable>
                </View>
              </Panel>
            )}

            {feedback && (
              <View className="mt-4 flex-row items-center gap-2">
                {feedback.startsWith('Card') && !isFeedbackError(feedback) && (
                  <Check color={palette.accent} size={16} />
                )}
                <Text
                  accessibilityLiveRegion="polite"
                  className={`font-inter-medium text-sm ${isFeedbackError(feedback) ? 'text-danger' : 'text-accent'}`}
                >
                  {feedback}
                </Text>
              </View>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

function isFeedbackError(message: string) {
  const normalized = message.toLowerCase();
  return normalized.includes('could not') || normalized.includes('available');
}

function CardAction({
  disabled,
  icon,
  label,
  onPress,
  primary = false,
}: {
  disabled: boolean;
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={`h-11 flex-row items-center gap-2 rounded-xl px-4 ${
        primary ? 'bg-navy dark:bg-accent' : 'bg-surface-2 dark:bg-surface-2-dark'
      } ${disabled ? 'opacity-50' : 'active:opacity-80'}`}
      disabled={disabled}
      onPress={onPress}
    >
      {icon}
      <Text className={`font-inter-semibold text-sm ${primary ? 'text-white' : 'text-accent'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function CardDetailRow({
  bold = false,
  label,
  value,
}: {
  bold?: boolean;
  label: string;
  value: string;
}) {
  return (
    <Text className="font-inter text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
      <Text className="font-inter-semibold text-muted dark:text-muted-dark">{label}: </Text>
      <Text className={bold ? 'font-inter-bold' : 'font-inter-medium'}>{value}</Text>
    </Text>
  );
}
