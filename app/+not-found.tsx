import { Link } from 'expo-router';
import { Text, View } from 'react-native';

export default function NotFoundScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-canvas px-6 dark:bg-canvas-dark">
      <Text className="font-inter-bold text-2xl text-ink dark:text-ink-dark">
        This page isn’t available
      </Text>
      <Text className="mt-2 text-center font-inter text-sm text-muted dark:text-muted-dark">
        The screen may be part of a later MealPass phase.
      </Text>
      <Link href="/" className="mt-5 font-inter-semibold text-sm text-accent">
        Return to MealPass
      </Link>
    </View>
  );
}
