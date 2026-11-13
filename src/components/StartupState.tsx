import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type StartupStateProps = {
  message?: string;
  onRetry?: () => void;
};

export function StartupState({ message, onRetry }: StartupStateProps) {
  return (
    <View className="flex-1 items-center justify-center bg-canvas px-6 dark:bg-canvas-dark">
      {onRetry ? null : <ActivityIndicator color="#1D4ED8" size="large" />}
      <Text className="mt-4 text-center font-inter-semibold text-base text-ink dark:text-ink-dark">
        {onRetry ? 'MealPass couldn’t start' : 'Preparing MealPass'}
      </Text>
      {message && (
        <Text className="mt-2 max-w-md text-center font-inter text-sm leading-6 text-muted dark:text-muted-dark">
          {message}
        </Text>
      )}
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          className="mt-5 rounded-xl bg-navy px-5 py-3 dark:bg-accent"
          onPress={onRetry}
        >
          <Text className="font-inter-semibold text-sm text-white">Try again</Text>
        </Pressable>
      )}
    </View>
  );
}
