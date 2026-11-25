import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export function signalVerificationResult(approved: boolean) {
  if (Platform.OS === 'web') return;
  const feedbackType = approved
    ? Haptics.NotificationFeedbackType.Success
    : Haptics.NotificationFeedbackType.Error;
  void Haptics.notificationAsync(feedbackType).catch((error: unknown) => {
    console.warn('Haptic feedback is unavailable.', error);
  });
}
