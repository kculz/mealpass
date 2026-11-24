import { router, useFocusEffect } from 'expo-router';
import { Check, Printer, Search, Share2, TicketCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { listActiveCards, type CardRecord } from '@/src/features/cards/card.service';
import { printCards, shareCardsAsPdf } from '@/src/features/cards/card-export.service';
import { palette } from '@/src/theme/colors';

type ScreenState =
  | { status: 'loading' }
  | { status: 'loaded'; cards: CardRecord[] }
  | { status: 'error'; message: string };

export default function CardsScreen() {
  const { state: auth } = useAuth();
  const [screenState, setScreenState] = useState<ScreenState>({ status: 'loading' });
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadCards = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setScreenState({ status: 'loading' });
    try {
      setScreenState({ status: 'loaded', cards: await listActiveCards(auth.user.id) });
    } catch (error) {
      setScreenState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not load participant cards.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadCards();
    }, [loadCards]),
  );

  const filteredCards =
    screenState.status === 'loaded'
      ? screenState.cards.filter((card) => {
          const query = search.trim().toLowerCase();
          return (
            !query ||
            card.participantName.toLowerCase().includes(query) ||
            card.registrationNumber.toLowerCase().includes(query)
          );
        })
      : [];

  const targetCards =
    selectedIds.length > 0
      ? filteredCards.filter((card) => selectedIds.includes(card.registrationId))
      : filteredCards;

  function toggleSelection(registrationId: number) {
    setSelectedIds((current) =>
      current.includes(registrationId)
        ? current.filter((id) => id !== registrationId)
        : [...current, registrationId],
    );
  }

  async function handleBulkAction(action: 'print' | 'share') {
    if (targetCards.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (action === 'print') await printCards(targetCards);
      else await shareCardsAsPdf(targetCards);
      setFeedback(
        `${targetCards.length} card${targetCards.length === 1 ? '' : 's'} ${
          action === 'print' ? 'sent to print' : 'prepared as PDF (12 per A4 sheet)'
        }.`,
      );
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : `Could not ${action} cards.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-7xl px-5 pb-10 pt-7 md:px-8 lg:px-10">
        <PageHeader
          title="Participant cards"
          description="Preview, print, or share active conference cards. QR codes contain only a versioned random card ID."
        />
        <View className="mt-6 h-12 flex-row items-center rounded-xl border border-border bg-surface px-4 dark:border-border-dark dark:bg-surface-dark">
          <Search color={palette.muted} size={17} />
          <TextInput
            onChangeText={setSearch}
            placeholder="Search participant or registration number"
            placeholderTextColor={palette.placeholder}
            value={search}
            className="ml-3 flex-1 font-inter text-sm text-ink dark:text-ink-dark"
          />
        </View>

        {screenState.status === 'loaded' && screenState.cards.length > 0 && (
          <View className="mt-4 flex-row flex-wrap items-center gap-3">
            <ActionButton
              disabled={busy || targetCards.length === 0}
              icon={<Share2 color={palette.white} size={16} />}
              label={
                busy
                  ? 'Preparing PDF…'
                  : `Download PDF (${targetCards.length})`
              }
              onPress={() => void handleBulkAction('share')}
              primary
            />
            <ActionButton
              disabled={busy || targetCards.length === 0}
              icon={<Printer color={palette.accent} size={16} />}
              label={`Print (${targetCards.length})`}
              onPress={() => void handleBulkAction('print')}
            />
            {filteredCards.length > 0 && (
              <Pressable
                accessibilityRole="button"
                className="px-2 py-2"
                onPress={() =>
                  setSelectedIds(
                    selectedIds.length === filteredCards.length
                      ? []
                      : filteredCards.map((card) => card.registrationId),
                  )
                }
              >
                <Text className="font-inter-semibold text-xs text-accent">
                  {selectedIds.length === filteredCards.length ? 'Clear selection' : 'Select all'}
                </Text>
              </Pressable>
            )}
          </View>
        )}
        {feedback && (
          <Text
            accessibilityLiveRegion="polite"
            className={`mt-3 font-inter-medium text-sm ${
              feedback.toLowerCase().includes('could not') ||
              feedback.toLowerCase().includes('available')
                ? 'text-danger'
                : 'text-accent'
            }`}
          >
            {feedback}
          </Text>
        )}

        <View className="mt-5 gap-3">
          {screenState.status === 'loading' && (
            <Panel>
              <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                Loading active conference cards…
              </Text>
            </Panel>
          )}
          {screenState.status === 'error' && (
            <Panel>
              <Text className="font-inter-medium text-sm text-danger">{screenState.message}</Text>
              <Pressable
                accessibilityRole="button"
                className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
                onPress={() => void loadCards()}
              >
                <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
              </Pressable>
            </Panel>
          )}
          {screenState.status === 'loaded' &&
            (filteredCards.length === 0 ? (
              <Panel className="items-center px-6 py-12">
                <TicketCheck color={palette.accent} size={25} />
                <Text className="mt-4 font-inter-semibold text-base text-ink dark:text-ink-dark">
                  {search.trim() ? 'No matching cards' : 'No active cards yet'}
                </Text>
                <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
                  Active participant cards appear after registration.
                </Text>
              </Panel>
            ) : (
              filteredCards.map((card) => {
                const isSelected = selectedIds.includes(card.registrationId);
                return (
                  <Panel
                    className="flex-row items-center justify-between gap-3"
                    key={card.registrationId}
                  >
                    <Pressable
                      accessibilityLabel={`Select ${card.participantName}`}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected }}
                      className={`h-6 w-6 items-center justify-center rounded-md border ${
                        isSelected
                          ? 'border-accent bg-accent'
                          : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
                      }`}
                      onPress={() => toggleSelection(card.registrationId)}
                    >
                      {isSelected && <Check color={palette.white} size={14} />}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      className="flex-1 flex-row flex-wrap items-center justify-between gap-3"
                      onPress={() =>
                        router.push({
                          pathname: '/cards/[registrationId]',
                          params: { registrationId: String(card.registrationId) },
                        })
                      }
                    >
                      <View>
                        <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                          {card.participantName}
                        </Text>
                        <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
                          {card.registrationNumber} · {card.packageName}
                        </Text>
                      </View>
                      <Text className="font-inter-medium text-xs capitalize text-accent">
                        {card.registrationStatus}
                      </Text>
                    </Pressable>
                  </Panel>
                );
              })
            ))}
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
}

function ActionButton({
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
