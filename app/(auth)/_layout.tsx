import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ headerShown: false }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="setup-flow" options={{ headerShown: false }} />
      <Stack.Screen name="change-pin" options={{ title: 'Change PIN' }} />
      <Stack.Screen name="pin-entry" options={{ headerShown: false }} />
    </Stack>
  );
}
