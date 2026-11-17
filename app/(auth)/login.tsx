import { router } from 'expo-router';
import { ArrowRight, Eye, EyeOff, HeartHandshake, LockKeyhole, Mail, ShieldCheck, Utensils } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/src/components/KeyboardAwareScrollView';
import { AppMark, ThemeCycleButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { palette } from '@/src/theme/colors';

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const showWelcomePanel = width >= 900;

  async function handleSignIn() {
    setError(null);
    setBusy(true);
    try {
      const user = await signIn({ email, password });
      router.replace(user.role === 'admin' ? '/dashboard' : '/verify');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark" edges={['top', 'bottom']}>
      <View className="flex-1 flex-row">
        {showWelcomePanel && (
          <View className="flex-1 justify-between bg-navy px-12 py-10">
            <AppMark inverse />
            <View className="max-w-lg">
              <View className="mb-6 flex-row items-center gap-3">
                <View className="h-14 w-14 items-center justify-center rounded-2xl bg-accent">
                  <Utensils color={palette.white} size={26} />
                </View>
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-crimson">
                  <HeartHandshake color={palette.white} size={20} />
                </View>
              </View>
              <Text className="font-inter-bold text-4xl leading-[46px] text-white">
                Hospitality, thoughtfully served.
              </Text>
              <Text className="mt-4 max-w-md font-inter text-base leading-7 text-white/80">
                A simpler way for your church team to welcome guests and care for every meal.
              </Text>
              <View className="mt-8 flex-row items-center gap-3">
                <ShieldCheck color={palette.softBlue} size={19} />
                <Text className="font-inter-medium text-sm text-white/85">
                  Works offline. Built for your event team.
                </Text>
              </View>
            </View>
            <Text className="font-inter text-xs text-white/45">MEALPASS · CHURCH EVENTS</Text>
          </View>
        )}

        <View className="flex-1">
          <View className="flex-row items-center justify-between px-6 pt-5 md:px-10">
            <View className={showWelcomePanel ? 'opacity-0' : ''}>
              {!showWelcomePanel && <AppMark />}
            </View>
            <ThemeCycleButton />
          </View>

          <KeyboardAwareScrollView
            className="flex-1"
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          >
            <View className="px-6 py-10 md:px-12 lg:px-20">
            <View className="w-full self-center md:max-w-md">
              <Text className="font-inter-semibold text-sm text-crimson">CHURCH CONFERENCE</Text>
              <Text className="mt-3 font-inter-bold text-3xl text-ink dark:text-ink-dark">
                Welcome back
              </Text>
              <Text className="mt-2 font-inter text-base leading-6 text-muted dark:text-muted-dark">
                Sign in to manage your event or continue to meal service.
              </Text>

              <View className="mt-8 gap-5">
                <View>
                  <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">
                    Email address
                  </Text>
                  <View className="h-14 flex-row items-center rounded-xl border border-border bg-surface px-4 dark:border-border-dark dark:bg-surface-dark">
                    <Mail color={palette.muted} size={18} />
                    <TextInput
                      autoCapitalize="none"
                      autoComplete="email"
                      keyboardType="email-address"
                      onChangeText={setEmail}
                      placeholder="you@church.org"
                      placeholderTextColor={palette.placeholder}
                      value={email}
                      className="ml-3 flex-1 font-inter text-base text-ink dark:text-ink-dark"
                    />
                  </View>
                </View>

                <View>
                  <View className="mb-2 flex-row items-center justify-between">
                    <Text className="font-inter-medium text-sm text-ink dark:text-ink-dark">
                      Password
                    </Text>
                    <Text className="font-inter text-xs text-muted dark:text-muted-dark">
                      Local account
                    </Text>
                  </View>
                  <View className="h-14 flex-row items-center rounded-xl border border-border bg-surface px-4 dark:border-border-dark dark:bg-surface-dark">
                    <LockKeyhole color={palette.muted} size={18} />
                    <TextInput
                      autoComplete="password"
                      onChangeText={setPassword}
                      placeholder="Enter your password"
                      placeholderTextColor={palette.placeholder}
                      secureTextEntry={!showPassword}
                      value={password}
                      className="ml-3 flex-1 font-inter text-base text-ink dark:text-ink-dark"
                    />
                    <Pressable
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      accessibilityRole="button"
                      className="ml-2 p-1 active:opacity-70"
                      onPress={() => setShowPassword((current) => !current)}
                    >
                      {showPassword ? (
                        <EyeOff color={palette.muted} size={18} />
                      ) : (
                        <Eye color={palette.muted} size={18} />
                      )}
                    </Pressable>
                  </View>
                </View>

                {error && (
                  <Text className="font-inter-medium text-sm text-danger" accessibilityLiveRegion="polite">
                    {error}
                  </Text>
                )}

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: busy }}
                  className={`h-14 flex-row items-center justify-center gap-2 rounded-xl bg-accent px-5 ${
                    busy ? 'opacity-60' : 'active:opacity-80'
                  }`}
                  disabled={busy}
                  onPress={() => void handleSignIn()}
                >
                  <Text className="font-inter-semibold text-base text-white">
                    {busy ? 'Signing in…' : 'Sign in'}
                  </Text>
                  <ArrowRight color={palette.white} size={18} />
                </Pressable>

                <Text className="text-center font-inter text-xs leading-5 text-muted dark:text-muted-dark">
                  Use your local administrator or attendant account.
                </Text>
              </View>

              <Text className="mt-8 text-center font-inter text-xs leading-5 text-muted dark:text-muted-dark">
                Accounts are stored only on this device. No internet connection is required.
              </Text>
            </View>
          </View>
          </KeyboardAwareScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
}
