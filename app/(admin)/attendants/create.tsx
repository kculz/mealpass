import { router } from 'expo-router';
import { ArrowLeft, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { PageHeader, Panel } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { createAttendantAccount } from '@/src/features/auth/auth.service';
import { palette } from '@/src/theme/colors';

export default function CreateAttendantScreen() {
  const { state: auth } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleCreate() {
    if (auth.status !== 'signed-in') return;
    setError(null);
    setSaving(true);
    try {
      await createAttendantAccount(auth.user.id, { displayName, email, password });
      router.replace('/attendants');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the attendant account.');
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
            Back to attendants
          </Text>
        </Pressable>
        <PageHeader
          eyebrow="LOCAL ATTENDANT ACCOUNT"
          title="Add an attendant"
          description="The attendant can sign in on this device to scan cards and verify meals."
        />
        <Panel className="mt-6 gap-5">
          <AccountField
            icon={<UserRound color={palette.muted} size={18} />}
            label="Attendant name"
            onChangeText={setDisplayName}
            placeholder="Full name"
            value={displayName}
          />
          <AccountField
            icon={<Mail color={palette.muted} size={18} />}
            keyboardType="email-address"
            label="Email address"
            onChangeText={setEmail}
            placeholder="attendant@church.org"
            value={email}
          />
          <AccountField
            icon={<LockKeyhole color={palette.muted} size={18} />}
            label="Password (at least 4 characters)"
            onChangeText={setPassword}
            placeholder="Set a password"
            secureTextEntry
            value={password}
          />
          <Text className="font-inter text-xs leading-5 text-muted dark:text-muted-dark">
            Share the email and password with the attendant so they can sign in on this device.
          </Text>
          {error && (
            <Text accessibilityLiveRegion="polite" className="font-inter-medium text-sm text-danger">
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: saving }}
            className={`h-12 flex-row items-center justify-center gap-2 rounded-xl bg-navy px-5 dark:bg-accent ${
              saving ? 'opacity-60' : 'active:opacity-80'
            }`}
            disabled={saving}
            onPress={() => void handleCreate()}
          >
            <Check color={palette.white} size={17} />
            <Text className="font-inter-semibold text-sm text-white">
              {saving ? 'Creating account…' : 'Create attendant account'}
            </Text>
          </Pressable>
        </Panel>
      </View>
    </KeyboardAwareScrollView>
  );
}

function AccountField({
  icon,
  keyboardType = 'default',
  label,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  value,
}: {
  icon: React.ReactNode;
  keyboardType?: 'default' | 'email-address';
  label: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  secureTextEntry?: boolean;
  value: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View>
      <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
      <View className="h-14 flex-row items-center rounded-xl border border-border bg-surface px-4 dark:border-border-dark dark:bg-surface-dark">
        {icon}
        <TextInput
          autoCapitalize={keyboardType === 'email-address' ? 'none' : 'words'}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.placeholder}
          secureTextEntry={secureTextEntry && !visible}
          value={value}
          className="ml-3 flex-1 font-inter text-base text-ink dark:text-ink-dark"
        />
        {secureTextEntry && (
          <Pressable
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            accessibilityRole="button"
            className="ml-2 p-1 active:opacity-70"
            onPress={() => setVisible((current) => !current)}
          >
            {visible ? <EyeOff color={palette.muted} size={18} /> : <Eye color={palette.muted} size={18} />}
          </Pressable>
        )}
      </View>
    </View>
  );
}
