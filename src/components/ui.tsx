import { Monitor, Moon, Sun } from 'lucide-react-native';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { palette } from '@/src/theme/colors';
import { useTheme } from '@/src/theme/ThemeProvider';

type PanelProps = PropsWithChildren<{ className?: string }>;

export function Panel({ children, className = '' }: PanelProps) {
  return (
    <View
      className={`rounded-2xl border border-border bg-surface p-5 dark:border-border-dark dark:bg-surface-dark md:p-6 ${className}`}
    >
      {children}
    </View>
  );
}

export function AppMark({ inverse = false, size = 'normal' }: { inverse?: boolean; size?: 'normal' | 'large' }) {
  const iconSize = size === 'large' ? 28 : 19;
  return (
    <View className="flex-row items-center gap-3">
      <View
        className={`relative items-center justify-center rounded-xl ${
          inverse ? 'border border-white/25 bg-white/15' : 'bg-accent'
        } ${size === 'large' ? 'h-14 w-14 rounded-2xl' : 'h-9 w-9'}`}
      >
        <Text className="font-inter-bold text-white" style={{ fontSize: iconSize }}>
          M
        </Text>
        <View
          className={`absolute -bottom-0.5 -right-0.5 rounded-full border-2 ${
            inverse ? 'border-navy bg-crimson' : 'border-surface bg-crimson dark:border-surface-dark'
          } ${size === 'large' ? 'h-4 w-4' : 'h-3 w-3'}`}
        />
      </View>
      <View>
        <Text
          className={`font-inter-bold text-lg ${inverse ? 'text-white' : 'text-ink dark:text-ink-dark'}`}
        >
          MealPass
        </Text>
        {size === 'large' && (
          <Text className="mt-0.5 font-inter-medium text-[10px] tracking-[2px] text-white/80">
            CHURCH EVENTS
          </Text>
        )}
      </View>
    </View>
  );
}

export function ThemeCycleButton() {
  const { cycleMode, mode } = useTheme();
  const Icon = mode === 'dark' ? Moon : mode === 'light' ? Sun : Monitor;
  const label = mode === 'system' ? 'System' : mode === 'light' ? 'Light' : 'Dark';

  return (
    <Pressable
      accessibilityLabel={`Appearance is ${label}. Change appearance`}
      accessibilityRole="button"
      className="h-10 flex-row items-center gap-2 rounded-lg border border-border bg-surface px-3 active:opacity-70 dark:border-border-dark dark:bg-surface-dark"
      onPress={cycleMode}
    >
      <Icon color={palette.muted} size={16} />
      <Text className="font-inter-medium text-xs text-muted dark:text-muted-dark">{label}</Text>
    </Pressable>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description: string;
}) {
  return (
    <View>
      {eyebrow && (
        <Text className="mb-2 font-inter-semibold text-[11px] tracking-[1.4px] text-sky-700 dark:text-sky-300">
          {eyebrow}
        </Text>
      )}
      <Text className="font-inter-bold text-2xl text-ink dark:text-ink-dark md:text-3xl">{title}</Text>
      <Text className="mt-2 max-w-2xl font-inter text-sm leading-6 text-muted dark:text-muted-dark md:text-base">
        {description}
      </Text>
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <View className="flex-1">
        <Text className="font-inter-semibold text-base text-ink dark:text-ink-dark">{title}</Text>
        <Text className="mt-1 font-inter text-xs leading-5 text-muted dark:text-muted-dark">
          {subtitle}
        </Text>
      </View>
      {action}
    </View>
  );
}

type StatCardProps = {
  accent: 'blue' | 'red' | 'royal' | 'softBlue';
  icon: ReactNode;
  label: string;
  trend: string;
  value: string;
};

const accentStyles: Record<StatCardProps['accent'], string> = {
  blue: 'bg-sky-50 dark:bg-sky-950/60',
  red: 'bg-red-50 dark:bg-red-950/60',
  royal: 'bg-surface-2 dark:bg-surface-2-dark',
  softBlue: 'bg-sky-100/80 dark:bg-sky-900/50',
};

export function StatCard({ accent, icon, label, trend, value }: StatCardProps) {
  return (
    <View className="min-w-[45%] flex-1 rounded-2xl border border-border bg-surface p-4 dark:border-border-dark dark:bg-surface-dark md:min-w-[220px] md:p-5">
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-medium text-xs text-muted dark:text-muted-dark">{label}</Text>
        <View className={`h-9 w-9 items-center justify-center rounded-xl ${accentStyles[accent]}`}>
          {icon}
        </View>
      </View>
      <Text className="mt-3 font-inter-bold text-2xl text-ink dark:text-ink-dark">{value}</Text>
      <Text className="mt-1 font-inter text-xs text-muted dark:text-muted-dark">{trend}</Text>
    </View>
  );
}
