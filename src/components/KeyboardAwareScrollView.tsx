import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewProps,
} from 'react-native';

export function KeyboardAwareScrollView({
  children,
  keyboardShouldPersistTaps = 'handled',
  ...scrollViewProps
}: ScrollViewProps) {
  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}
    >
      <ScrollView {...scrollViewProps} keyboardShouldPersistTaps={keyboardShouldPersistTaps}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
