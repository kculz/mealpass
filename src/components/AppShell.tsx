import { Href, router, usePathname } from 'expo-router';
import {
  BarChart3,
  BookUser,
  CalendarDays,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  QrCode,
  ScanLine,
  Settings,
  UserRound,
  UsersRound,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { PropsWithChildren } from 'react';
import { Alert, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppMark, ThemeCycleButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { palette } from '@/src/theme/colors';

type Role = 'admin' | 'attendant';
type NavigationItem = { label: string; href: Href; icon: LucideIcon };

const adminItems: NavigationItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Participants', href: '/participants', icon: UsersRound },
  { label: 'Cards', href: '/cards', icon: QrCode },
  { label: 'Packages', href: '/packages', icon: Package },
  { label: 'Meal verification', href: '/verification', icon: ScanLine },
  { label: 'Payments', href: '/payments', icon: CreditCard },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Attendants', href: '/attendants', icon: BookUser },
  { label: 'Conference', href: '/conference', icon: CalendarDays },
  { label: 'Settings', href: '/settings', icon: Settings },
];

const attendantItems: NavigationItem[] = [
  { label: 'Verify meal', href: '/verify', icon: ScanLine },
  { label: 'Recent scans', href: '/recent-scans', icon: ClipboardList },
];

export function AppShell({ children, role }: PropsWithChildren<{ role: Role }>) {
  const { signOut, state } = useAuth();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const desktop = width >= 900;
  const tablet = width >= 600;
  const items = role === 'admin' ? adminItems : attendantItems;
  const mainItems =
    role === 'admin'
      ? [adminItems[0], adminItems[1], adminItems[2], adminItems[4], adminItems[9]]
      : attendantItems;
  const activeTitle = [...items].reverse().find((item) => isActive(pathname, item.href))?.label;
  const displayName = state.status === 'signed-in' ? state.user.displayName : role === 'admin' ? 'Administrator' : 'Meal attendant';

  async function handleSignOut() {
    try {
      await signOut();
      router.replace('/login');
    } catch (error) {
      Alert.alert(
        'Unable to sign out',
        error instanceof Error ? error.message : 'Please try again.',
      );
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-surface dark:bg-surface-dark" edges={['top', 'bottom']}>
      <View className="flex-1 flex-row">
        {desktop && (
          <View className="w-64 border-r border-border bg-surface px-4 py-6 dark:border-border-dark dark:bg-surface-dark">
            <View className="mb-8 px-2">
              <AppMark />
              <Text className="ml-[52px] mt-1 font-inter text-[10px] tracking-[1.2px] text-muted dark:text-muted-dark">
                CHURCH EVENTS
              </Text>
            </View>
            <Text className="mb-3 px-3 font-inter-semibold text-[10px] tracking-[1.2px] text-muted dark:text-muted-dark">
              {role === 'admin' ? 'WORKSPACE' : 'MEAL SERVICE'}
            </Text>
            <View className="gap-1">
              {items.map((item) => (
                <NavigationButton
                  active={isActive(pathname, item.href)}
                  compact={false}
                  item={item}
                  key={item.label}
                />
              ))}
            </View>
            <View className="mt-auto border-t border-border pt-4 dark:border-border-dark">
              <View className="mb-4 flex-row items-center gap-3 px-2">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-2 dark:bg-surface-2-dark">
                  <UserRound color={palette.muted} size={18} />
                </View>
                <View className="flex-1">
                  <Text className="font-inter-semibold text-xs text-ink dark:text-ink-dark">
                    {displayName}
                  </Text>
                  <Text className="mt-1 font-inter text-[10px] capitalize text-muted dark:text-muted-dark">
                    {role}
                  </Text>
                </View>
              </View>
              <View className="flex-row items-center justify-between px-2">
                <ThemeCycleButton />
                <Pressable
                  accessibilityLabel="Sign out"
                  accessibilityRole="button"
                  className="h-10 w-10 items-center justify-center rounded-lg active:bg-surface-2 dark:active:bg-surface-2-dark"
                  onPress={() => void handleSignOut()}
                >
                  <LogOut color={palette.muted} size={17} />
                </Pressable>
              </View>
            </View>
          </View>
        )}

        <View className="flex-1">
          {!desktop && (
            <View className="flex-row items-center justify-between border-b border-border bg-surface px-5 py-3 dark:border-border-dark dark:bg-surface-dark">
              <AppMark />
              <View className="flex-row items-center gap-2">
                <ThemeCycleButton />
                <Pressable
                  accessibilityLabel="Sign out"
                  accessibilityRole="button"
                  className="h-10 w-10 items-center justify-center rounded-lg active:bg-surface-2 dark:active:bg-surface-2-dark"
                  onPress={() => void handleSignOut()}
                >
                  <LogOut color={palette.crimson} size={17} />
                </Pressable>
              </View>
            </View>
          )}
          {tablet && (
            <ScrollView
              className="max-h-14 border-b border-border bg-surface dark:border-border-dark dark:bg-surface-dark"
              contentContainerClassName="items-center gap-1 px-4 py-2"
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {items.map((item) => (
                <NavigationButton
                  active={isActive(pathname, item.href)}
                  compact
                  item={item}
                  key={item.label}
                />
              ))}
            </ScrollView>
          )}
          <View className="flex-1">{children}</View>
          {!tablet && (
            <View className="flex-row border-t border-border bg-surface px-2 pb-1 pt-2 dark:border-border-dark dark:bg-surface-dark">
              {mainItems.map((item) => (
                <NavigationButton
                  active={isActive(pathname, item.href)}
                  compact
                  item={item}
                  key={item.label}
                  vertical
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

function isActive(pathname: string, href: Href) {
  const route = String(href).replace(/^\//, '');
  const routeName = route.split('/').at(-1) ?? '';
  return pathname.endsWith(`/${routeName}`) || pathname.includes(`/${routeName}/`);
}

function NavigationButton({
  active,
  compact,
  item,
  vertical = false,
}: {
  active: boolean;
  compact: boolean;
  item: NavigationItem;
  vertical?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      className={`rounded-xl active:opacity-70 ${
        vertical
          ? 'min-w-0 flex-1 items-center gap-1 px-1 py-1'
          : compact
            ? 'flex-row items-center gap-2 px-3 py-2'
            : 'flex-row items-center gap-3 px-3 py-3'
      } ${active ? 'bg-surface-2 dark:bg-surface-2-dark' : ''}`}
      onPress={() => router.push(item.href)}
    >
      <item.icon color={active ? palette.accent : palette.muted} size={18} />
      <Text
        className={`font-inter-medium ${
          vertical ? 'text-[10px]' : 'text-xs'
        } ${active ? 'text-sky-700 dark:text-sky-300' : 'text-muted dark:text-muted-dark'}`}
        numberOfLines={1}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}
