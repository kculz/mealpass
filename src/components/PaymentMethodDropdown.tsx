import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { palette } from '@/src/theme/colors';

export const PAYMENT_METHODS = [
  'Cash',
  'EcoCash',
  'InnBucks',
  'Bank Transfer',
  'Card / POS',
  'Other',
] as const;

export function PaymentMethodDropdown({
  label = 'Payment method',
  onChange,
  value,
}: {
  label?: string;
  onChange: (method: string) => void;
  value: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Text className="mb-2 font-inter-medium text-sm text-ink dark:text-ink-dark">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="h-12 flex-row items-center justify-between rounded-xl border border-border bg-surface px-4 active:opacity-80 dark:border-border-dark dark:bg-surface-dark"
        onPress={() => setOpen((current) => !current)}
      >
        <Text
          className={`font-inter text-sm ${
            value ? 'text-ink dark:text-ink-dark' : 'text-muted dark:text-muted-dark'
          }`}
        >
          {value || 'Select payment method'}
        </Text>
        {open ? (
          <ChevronUp color={palette.muted} size={18} />
        ) : (
          <ChevronDown color={palette.muted} size={18} />
        )}
      </Pressable>

      {open && (
        <View className="mt-2 overflow-hidden rounded-xl border border-border bg-surface dark:border-border-dark dark:bg-surface-dark">
          {PAYMENT_METHODS.map((option) => {
            const selected = value === option;
            return (
              <Pressable
                accessibilityRole="menuitem"
                className={`flex-row items-center justify-between border-b border-border px-4 py-3 last:border-b-0 dark:border-border-dark ${
                  selected ? 'bg-blue-50 dark:bg-blue-950/50' : 'active:bg-surface-2 dark:active:bg-surface-2-dark'
                }`}
                key={option}
                onPress={() => {
                  onChange(option);
                  setOpen(false);
                }}
              >
                <Text
                  className={`font-inter-medium text-sm ${
                    selected ? 'text-accent' : 'text-ink dark:text-ink-dark'
                  }`}
                >
                  {option}
                </Text>
                {selected && <Check color={palette.accent} size={16} />}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
