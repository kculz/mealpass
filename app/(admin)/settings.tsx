import { router, useFocusEffect } from 'expo-router';
import { Check, Eye, EyeOff, LockKeyhole, LogOut, Monitor, Moon, Save, Sun, UserRound } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel, SectionTitle } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { changePassword } from '@/src/features/auth/auth.service';
import {
  DEFAULT_CARD_GREETING,
  getCardGreeting,
  saveCardGreeting,
} from '@/src/features/cards/card.service';
import { palette } from '@/src/theme/colors';
import { useTheme, type ThemeMode } from '@/src/theme/ThemeProvider';

const quickEmojis = ['🍽️', '🙏', '❤️', '✨', '😊', '🎉'];

const appearanceOptions: Array<{ mode: ThemeMode; label: string; icon: typeof Monitor }> = [
  { mode: 'system', label: 'System', icon: Monitor },
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
];

export default function SettingsScreen() {
  const { signOut, state: auth } = useAuth();
  const { mode, setMode } = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [cardGreeting, setCardGreeting] = useState(DEFAULT_CARD_GREETING);
  const [savingGreeting, setSavingGreeting] = useState(false);
  const [greetingFeedback, setGreetingFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const user = auth.status === 'signed-in' ? auth.user : null;

  useFocusEffect(
    useCallback(() => {
      void getCardGreeting()
        .then(setCardGreeting)
        .catch(() => {});
    }, []),
  );

  async function handleSaveGreeting() {
    if (!user || savingGreeting) return;
    setGreetingFeedback(null);
    setSavingGreeting(true);
    try {
      const saved = await saveCardGreeting(user.id, cardGreeting);
      setCardGreeting(saved);
      setGreetingFeedback({ kind: 'success', text: 'Meal card message saved.' });
    } catch (error) {
      setGreetingFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not save meal card message.',
      });
    } finally {
      setSavingGreeting(false);
    }
  }

  async function handlePasswordChange() {
    if (!user || saving) return;
    setFeedback(null);
    if (newPassword !== confirmPassword) {
      setFeedback({ kind: 'error', text: 'The new passwords do not match.' });
      return;
    }

    setSaving(true);
    try {
      await changePassword(user.id, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ kind: 'success', text: 'Password updated.' });
    } catch (error) {
      setFeedback({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not update password.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.replace('/login');
  }

  return (
    <KeyboardAwareScrollView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="mx-auto w-full max-w-4xl px-5 pb-10 pt-7 md:px-8">
        <PageHeader
          eyebrow="SETTINGS"
          title="App settings"
          description="Adjust appearance and manage your administrator account."
        />

        <View className="mt-7 gap-5">
          <Panel>
            <SectionTitle
              subtitle="Choose how MealPass looks on this device"
              title="Appearance"
            />
            <View className="mt-4 flex-row gap-3">
              {appearanceOptions.map((option) => {
                const active = mode === option.mode;
                const Icon = option.icon;
                return (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl border py-3 ${
                      active
                        ? 'border-accent bg-blue-50 dark:bg-blue-950/50'
                        : 'border-border bg-surface dark:border-border-dark dark:bg-surface-dark'
                    }`}
                    key={option.mode}
                    onPress={() => setMode(option.mode)}
                  >
                    <Icon color={active ? palette.accent : palette.muted} size={16} />
                    <Text
                      className={`font-inter-semibold text-sm ${
                        active ? 'text-accent' : 'text-ink dark:text-ink-dark'
                      }`}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Panel>

          {user && (
            <Panel>
              <SectionTitle
                subtitle="Signed-in local account"
                title="Account"
              />
              <View className="mt-4 flex-row items-center justify-between gap-4 rounded-xl bg-surface-2 p-4 dark:bg-surface-2-dark">
                <View className="flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-accent">
                    <UserRound color={palette.white} size={20} />
                  </View>
                  <View>
                    <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">
                      {user.displayName}
                    </Text>
                    <Text className="mt-0.5 font-inter text-xs text-muted dark:text-muted-dark">
                      {user.email} · {user.role}
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  className="flex-row items-center gap-2 rounded-xl bg-crimson px-4 py-2.5 active:opacity-80"
                  onPress={() => void handleSignOut()}
                >
                  <LogOut color={palette.white} size={15} />
                  <Text className="font-inter-semibold text-xs text-white">Sign out</Text>
                </Pressable>
              </View>
            </Panel>
          )}

          <Panel>
            <SectionTitle
              subtitle="Shown on every printed and previewed meal card"
              title="Meal card message"
            />
            <View className="mt-4 gap-3">
              <TextInput
                className="h-12 rounded-xl border border-border bg-surface px-4 font-inter text-sm text-ink dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
                maxLength={80}
                onChangeText={setCardGreeting}
                placeholder="Please enjoy your meal 🍽️"
                placeholderTextColor={palette.placeholder}
                value={cardGreeting}
              />
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="font-inter text-xs text-muted dark:text-muted-dark">Add emoji:</Text>
                {quickEmojis.map((emoji) => (
                  <Pressable
                    accessibilityRole="button"
                    className="rounded-lg border border-border bg-surface-2 px-3 py-1.5 active:opacity-70 dark:border-border-dark dark:bg-surface-2-dark"
                    key={emoji}
                    onPress={() => setCardGreeting((current) => `${current.trimEnd()} ${emoji}`.trim())}
                  >
                    <Text className="text-sm">{emoji}</Text>
                  </Pressable>
                ))}
              </View>
              {greetingFeedback && (
                <View className="flex-row items-center gap-2">
                  {greetingFeedback.kind === 'success' && <Check color={palette.accent} size={16} />}
                  <Text
                    accessibilityLiveRegion="polite"
                    className={`font-inter-medium text-sm ${
                      greetingFeedback.kind === 'error' ? 'text-danger' : 'text-accent'
                    }`}
                  >
                    {greetingFeedback.text}
                  </Text>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: savingGreeting }}
                className={`h-11 flex-row items-center justify-center gap-2 self-start rounded-xl bg-accent px-5 ${
                  savingGreeting ? 'opacity-60' : 'active:opacity-80'
                }`}
                disabled={savingGreeting}
                onPress={() => void handleSaveGreeting()}
              >
                <Save color={palette.white} size={15} />
                <Text className="font-inter-semibold text-sm text-white">
                  {savingGreeting ? 'Saving…' : 'Save message'}
                </Text>
              </Pressable>
            </View>
          </Panel>

          <Panel>
            <SectionTitle
              subtitle="Update your administrator sign-in password"
              title="Change password"
            />
            <View className="mt-4 gap-4">
              <PasswordField
                label="Current password"
                onChangeText={setCurrentPassword}
                placeholder="Enter current password"
                value={currentPassword}
              />
              <PasswordField
                label="New password (at least 4 characters)"
                onChangeText={setNewPassword}
                placeholder="Enter new password"
                value={newPassword}
              />
              <PasswordField
                label="Confirm new password"
                onChangeText={setConfirmPassword}
                placeholder="Re-enter new password"
                value={confirmPassword}
              />

              {feedback && (
                <View className="flex-row items-center gap-2">
                  {feedback.kind === 'success' && <Check color={palette.accent} size={16} />}
                  <Text
                    accessibilityLiveRegion="polite"
                    className={`font-inter-medium text-sm ${
                      feedback.kind === 'error' ? 'text-danger' : 'text-accent'
                    }`}
                  >
                    {feedback.text}
                  </Text>
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: saving }}
                className={`h-12 flex-row items-center justify-center gap-2 self-start rounded-xl bg-accent px-5 ${
                  saving ? 'opacity-60' : 'active:opacity-80'
                }`}
                disabled={saving}
                onPress={() => void handlePasswordChange()}
              >
                <LockKeyhole color={palette.white} size={16} />
                <Text className="font-inter-semibold text-sm text-white">
                  {saving ? 'Updating…' : 'Update password'}
                </Text>
              </Pressable>
            </View>
          </Panel>
        </View>
      </View>
    </KeyboardAwareScrollView>
  );
}

function PasswordField({
  label,
  onChangeText,
  placeholder,
  value,
}: {
  label: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View>
      <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
      <View className="h-12 flex-row items-center rounded-xl border border-border bg-surface px-4 dark:border-border-dark dark:bg-surface-dark">
        <TextInput
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.placeholder}
          secureTextEntry={!visible}
          value={value}
          className="flex-1 font-inter text-sm text-ink dark:text-ink-dark"
        />
        <Pressable
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          accessibilityRole="button"
          className="ml-2 p-1 active:opacity-70"
          onPress={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff color={palette.muted} size={17} /> : <Eye color={palette.muted} size={17} />}
        </Pressable>
      </View>
    </View>
  );
}
