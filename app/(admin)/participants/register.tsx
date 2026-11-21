import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronUp, UserPlus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PaymentMethodDropdown } from '@/src/components/PaymentMethodDropdown';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { palette } from '@/src/theme/colors';
import {
  createParticipantRegistration,
  getActiveConference,
  searchExistingParticipants,
  type ActiveConference,
  type ExistingParticipant,
  type RegistrationReceipt,
} from '@/src/features/registrations/registration.service';
import { listPackages, type MealPackage } from '@/src/features/packages/package.service';

type ConferenceState =
  | { status: 'loading' }
  | { status: 'ready'; conference: ActiveConference }
  | { status: 'missing' }
  | { status: 'error'; message: string };

export default function RegisterParticipantScreen() {
  const { state: auth } = useAuth();
  const [conferenceState, setConferenceState] = useState<ConferenceState>({ status: 'loading' });
  const [packages, setPackages] = useState<MealPackage[]>([]);
  const [packageError, setPackageError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [participantSearch, setParticipantSearch] = useState('');
  const [existingParticipants, setExistingParticipants] = useState<ExistingParticipant[]>([]);
  const [selectedParticipant, setSelectedParticipant] = useState<ExistingParticipant | null>(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const [participantSearchMessage, setParticipantSearchMessage] = useState<string | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [showExistingSearch, setShowExistingSearch] = useState(false);
  const [showOptionalContact, setShowOptionalContact] = useState(false);
  const [showOptionalPayment, setShowOptionalPayment] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<RegistrationReceipt | null>(null);

  const loadConference = useCallback(async () => {
    if (auth.status !== 'signed-in') return;
    setConferenceState({ status: 'loading' });
    try {
      const conference = await getActiveConference(auth.user.id);
      if (!conference) {
        setConferenceState({ status: 'missing' });
        return;
      }
      const availablePackages = await listPackages(auth.user.id);
      setConferenceState({ status: 'ready', conference });
      setPackages(availablePackages);
      setSelectedPackageId((current) =>
        availablePackages.some((mealPackage) => mealPackage.id === current)
          ? current
          : availablePackages[0]?.id ?? null,
      );
      setPackageError(null);
    } catch (cause) {
      setConferenceState({
        status: 'error',
        message: cause instanceof Error ? cause.message : 'Could not load the active conference.',
      });
    }
  }, [auth]);

  useFocusEffect(
    useCallback(() => {
      void loadConference();
    }, [loadConference]),
  );

  async function handleSubmit() {
    setError(null);
    if (auth.status !== 'signed-in') {
      setError('Sign in with an administrator account to register participants.');
      return;
    }
    setBusy(true);
    try {
      const result = await createParticipantRegistration(auth.user.id, {
        participantId: selectedParticipant?.id ?? null,
        fullName,
        phone,
        email,
        organisation,
        packageId: selectedPackageId ?? Number.NaN,
        paidMinorUnits: paidAmount.trim() ? Number(paidAmount) : 0,
        paymentMethod,
        paymentReference,
        paymentNotes,
      });
      setReceipt(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Participant registration failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleParticipantSearch() {
    if (auth.status !== 'signed-in') return;
    setSearchBusy(true);
    setParticipantSearchMessage(null);
    try {
      const results = await searchExistingParticipants(auth.user.id, participantSearch);
      setExistingParticipants(results);
      if (results.length === 0) setParticipantSearchMessage('No matching participant found.');
    } catch (cause) {
      setParticipantSearchMessage(
        cause instanceof Error ? cause.message : 'Could not search participants.',
      );
    } finally {
      setSearchBusy(false);
    }
  }

  function chooseExistingParticipant(participant: ExistingParticipant) {
    setSelectedParticipant(participant);
    setFullName(participant.fullName);
    setPhone(participant.phone ?? '');
    setEmail(participant.email ?? '');
    setOrganisation(participant.organisation ?? '');
    setExistingParticipants([]);
    setParticipantSearchMessage(null);
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'bottom']}>
      <KeyboardAwareScrollView className="flex-1">
        <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-6 md:px-8">
          <Pressable
            accessibilityRole="button"
            className="mb-5 flex-row items-center gap-2 self-start"
            onPress={() => router.back()}
          >
            <ArrowLeft color={palette.muted} size={17} />
            <Text className="font-inter-medium text-sm text-muted dark:text-muted-dark">
              Back to participants
            </Text>
          </Pressable>

          {receipt ? (
            <RegistrationSuccess receipt={receipt} onDone={() => router.replace('/participants')} />
          ) : (
            <>
              <PageHeader
                eyebrow="ADMINISTRATOR ACTION"
                title="Register a participant"
                description="Participant records and meal entitlements can only be created by an administrator."
              />
              {conferenceState.status === 'loading' && (
                <Panel className="mt-6">
                  <Text className="font-inter text-sm text-muted dark:text-muted-dark">
                    Loading conference details…
                  </Text>
                </Panel>
              )}
              {conferenceState.status === 'missing' && (
                <Panel className="mt-6">
                  <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                    No active conference
                  </Text>
                  <Text className="mt-2 font-inter text-sm text-muted dark:text-muted-dark">
                    Complete the initial workspace setup before registering participants.
                  </Text>
                </Panel>
              )}
              {conferenceState.status === 'error' && (
                <Panel className="mt-6">
                  <Text className="font-inter-medium text-sm text-danger">{conferenceState.message}</Text>
                  <Pressable
                    className="mt-4 self-start rounded-lg bg-surface-2 px-4 py-2 dark:bg-surface-2-dark"
                    onPress={() => void loadConference()}
                  >
                    <Text className="font-inter-semibold text-sm text-accent">Try again</Text>
                  </Pressable>
                </Panel>
              )}
              {conferenceState.status === 'ready' && (
                <View className="mt-6 gap-5">
                  <Panel>
                    <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                      {conferenceState.conference.name}
                    </Text>
                    <Text className="mt-1 font-inter text-sm text-muted dark:text-muted-dark">
                      {conferenceState.conference.venue} · {conferenceState.conference.startDate} –{' '}
                      {conferenceState.conference.endDate}
                    </Text>
                  </Panel>

                  <Panel>
                    <FormSectionTitle title="Participant" />
                    <View className="mt-4 gap-4">
                      <FormField
                        editable={!selectedParticipant}
                        label="Full name"
                        onChangeText={setFullName}
                        placeholder="Enter participant name"
                        value={fullName}
                      />

                      <FormField
                        editable={!selectedParticipant}
                        keyboardType="phone-pad"
                        label="Phone number"
                        onChangeText={setPhone}
                        placeholder="e.g. 099292928181"
                        value={phone}
                      />

                      {selectedParticipant && (
                        <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 px-3 py-2.5 dark:bg-blue-950/30">
                          <Text className="font-inter-medium text-xs text-accent">
                            Reusing {selectedParticipant.fullName}’s profile.
                          </Text>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => setSelectedParticipant(null)}
                          >
                            <Text className="font-inter-semibold text-xs text-accent">Clear</Text>
                          </Pressable>
                        </View>
                      )}

                      <CollapsibleToggle
                        expanded={showExistingSearch}
                        label="Returning participant? Find existing"
                        onToggle={() => setShowExistingSearch((current) => !current)}
                      />

                      {showExistingSearch && (
                        <View className="gap-3 rounded-xl bg-surface-2 p-3 dark:bg-surface-2-dark">
                          <View className="flex-row items-end gap-2">
                            <FormField
                              className="flex-1"
                              label="Search name, phone or email"
                              onChangeText={setParticipantSearch}
                              placeholder="Type at least 2 characters"
                              value={participantSearch}
                            />
                            <Pressable
                              accessibilityRole="button"
                              className="h-12 justify-center rounded-xl bg-accent px-4"
                              disabled={searchBusy}
                              onPress={() => void handleParticipantSearch()}
                            >
                              <Text className="font-inter-semibold text-xs text-white">
                                {searchBusy ? 'Searching…' : 'Search'}
                              </Text>
                            </Pressable>
                          </View>
                          {participantSearchMessage && (
                            <Text className="font-inter text-xs text-muted dark:text-muted-dark">
                              {participantSearchMessage}
                            </Text>
                          )}
                          {existingParticipants.map((participant) => (
                            <Pressable
                              key={participant.id}
                              accessibilityRole="button"
                              className="rounded-xl border border-border bg-surface p-3 dark:border-border-dark dark:bg-surface-dark"
                              onPress={() => chooseExistingParticipant(participant)}
                            >
                              <Text className="font-inter-semibold text-sm text-ink dark:text-ink-dark">
                                {participant.fullName}
                              </Text>
                              <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">
                                {[participant.phone, participant.email].filter(Boolean).join(' · ') ||
                                  'No phone or email'}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      )}

                      <CollapsibleToggle
                        expanded={showOptionalContact}
                        label="Optional details (Email, Organisation)"
                        onToggle={() => setShowOptionalContact((current) => !current)}
                      />

                      {showOptionalContact && (
                        <View className="gap-4">
                          <FormField
                            editable={!selectedParticipant}
                            keyboardType="email-address"
                            label="Email (optional)"
                            onChangeText={setEmail}
                            value={email}
                          />
                          <FormField
                            editable={!selectedParticipant}
                            label="Organisation (optional)"
                            onChangeText={setOrganisation}
                            value={organisation}
                          />
                        </View>
                      )}
                    </View>
                  </Panel>

                  <Panel>
                    <View className="flex-row items-start justify-between gap-3">
                      <View className="flex-1">
                        <FormSectionTitle title="Meal package" />
                        <Text className="mt-1 font-inter text-xs leading-5 text-muted dark:text-muted-dark">
                          Choose a package configured for this conference.
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push('/packages/create')}
                      >
                        <Text className="font-inter-semibold text-sm text-accent">Create package</Text>
                      </Pressable>
                    </View>
                    {packageError && (
                      <Text className="mt-3 font-inter-medium text-sm text-danger">
                        {packageError}
                      </Text>
                    )}
                    {packages.length === 0 ? (
                      <Text className="mt-4 font-inter text-sm text-muted dark:text-muted-dark">
                        Create a package before registering a participant.
                      </Text>
                    ) : (
                      <View className="mt-4 gap-3">
                        {packages.map((mealPackage) => (
                          <PackageChoice
                            key={mealPackage.id}
                            mealPackage={mealPackage}
                            selected={selectedPackageId === mealPackage.id}
                            onPress={() => setSelectedPackageId(mealPackage.id)}
                          />
                        ))}
                      </View>
                    )}
                  </Panel>

                  <Panel>
                    <FormSectionTitle title="Payment (optional)" />
                    <View className="mt-4 gap-4">
                      {(() => {
                        const selectedPrice =
                          packages.find((mealPackage) => mealPackage.id === selectedPackageId)
                            ?.priceMinorUnits ?? 0;
                        return (
                          <View className="flex-row items-end gap-2">
                            <FormField
                              className="flex-1"
                              keyboardType="number-pad"
                              label={`Amount paid (package: ${formatMinorUnits(selectedPrice)})`}
                              onChangeText={setPaidAmount}
                              placeholder="0 (leave blank if unpaid)"
                              value={paidAmount}
                            />
                            {selectedPrice > 0 && (
                              <Pressable
                                accessibilityRole="button"
                                className="h-12 justify-center rounded-xl bg-surface-2 px-4 active:opacity-80 dark:bg-surface-2-dark"
                                onPress={() => setPaidAmount(String(selectedPrice))}
                              >
                                <Text className="font-inter-semibold text-xs text-accent">Pay full</Text>
                              </Pressable>
                            )}
                          </View>
                        );
                      })()}
                      {Number(paidAmount) > 0 && (
                        <>
                          <PaymentMethodDropdown
                            onChange={setPaymentMethod}
                            value={paymentMethod}
                          />
                          <CollapsibleToggle
                            expanded={showOptionalPayment}
                            label="Optional payment details (Reference, Notes)"
                            onToggle={() => setShowOptionalPayment((current) => !current)}
                          />
                          {showOptionalPayment && (
                            <View className="gap-4">
                              <FormField
                                label="Payment reference (optional)"
                                onChangeText={setPaymentReference}
                                value={paymentReference}
                              />
                              <FormField
                                label="Payment notes (optional)"
                                onChangeText={setPaymentNotes}
                                value={paymentNotes}
                              />
                            </View>
                          )}
                        </>
                      )}
                    </View>
                  </Panel>

                  {error && (
                    <Text className="font-inter-medium text-sm text-danger" accessibilityLiveRegion="polite">
                      {error}
                    </Text>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: busy }}
                    className={`h-14 flex-row items-center justify-center gap-2 rounded-xl bg-navy px-5 dark:bg-accent ${
                      busy ? 'opacity-60' : 'active:opacity-80'
                    }`}
                    disabled={busy}
                    onPress={() => {
                      if (packages.length === 0) {
                        setPackageError('Create a meal package before registering this participant.');
                        return;
                      }
                      void handleSubmit();
                    }}
                  >
                    <UserPlus color={palette.white} size={18} />
                    <Text className="font-inter-semibold text-base text-white">
                      {busy ? 'Registering…' : 'Register participant'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

function RegistrationSuccess({
  onDone,
  receipt,
}: {
  onDone: () => void;
  receipt: RegistrationReceipt;
}) {
  return (
    <Panel className="mt-10 items-center px-6 py-10">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950">
        <Check color={palette.accent} size={26} />
      </View>
      <Text className="mt-5 font-inter-bold text-xl text-ink dark:text-ink-dark">
        Participant registered
      </Text>
      <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
        Registration {receipt.registrationNumber} · {receipt.entitlementsCreated} meal entitlements
        created
      </Text>
      <Text className="mt-3 text-center font-inter text-xs leading-5 text-muted dark:text-muted-dark">
        Card ID generated securely. QR card printing is added in a later phase.
      </Text>
      <Pressable
        accessibilityRole="button"
        className="mt-6 h-12 flex-row items-center justify-center gap-2 rounded-xl bg-navy px-5 dark:bg-accent"
        onPress={onDone}
      >
        <Text className="font-inter-semibold text-sm text-white">Back to participants</Text>
        <ArrowRight color={palette.white} size={16} />
      </Pressable>
    </Panel>
  );
}

function FormSectionTitle({ title }: { title: string }) {
  return <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">{title}</Text>;
}

function CollapsibleToggle({
  expanded,
  label,
  onToggle,
}: {
  expanded: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      className="flex-row items-center justify-between rounded-xl border border-border bg-canvas px-4 py-3 active:opacity-80 dark:border-border-dark dark:bg-canvas-dark"
      onPress={onToggle}
    >
      <Text className="font-inter-medium text-xs text-accent">{label}</Text>
      {expanded ? (
        <ChevronUp color={palette.accent} size={16} />
      ) : (
        <ChevronDown color={palette.accent} size={16} />
      )}
    </Pressable>
  );
}

function FormField({
  className = '',
  editable = true,
  keyboardType = 'default',
  label,
  onChangeText,
  placeholder,
  value,
}: {
  className?: string;
  editable?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'number-pad';
  label: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  value: string;
}) {
  return (
    <View className={className}>
      <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
      <TextInput
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'words'}
        editable={editable}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.placeholder}
        value={value}
        className="h-12 rounded-xl border border-border bg-surface px-4 font-inter text-sm text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
      />
    </View>
  );
}

function PackageChoice({
  mealPackage,
  onPress,
  selected,
}: {
  mealPackage: MealPackage;
  onPress: () => void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      className={`flex-row items-center gap-2 rounded-xl border px-3 py-2.5 ${
        selected
          ? 'border-accent bg-blue-50 dark:bg-blue-950/30'
          : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
      }`}
      onPress={onPress}
    >
      <View className="flex-1">
        <Text className={`font-inter-semibold text-sm ${selected ? 'text-accent' : 'text-ink dark:text-ink-dark'}`}>
          {mealPackage.name}
        </Text>
        <Text className="mt-1 font-inter text-xs leading-5 text-muted dark:text-muted-dark">
          {mealPackage.dates.join(', ')} · {mealPackage.meals.join(', ')}
        </Text>
        <Text className="mt-1 font-inter-medium text-xs text-muted dark:text-muted-dark">
          {formatMinorUnits(mealPackage.priceMinorUnits)} minor units
        </Text>
      </View>
      {selected && <Check color={palette.accent} size={17} />}
    </Pressable>
  );
}

function formatMinorUnits(amount: number) {
  return amount.toLocaleString();
}
