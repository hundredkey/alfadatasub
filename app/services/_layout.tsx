import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { TouchableOpacity, View } from 'react-native';
import { useThemeStore } from '../../store/useThemeStore';

export default function ServicesLayout() {
  const router = useRouter();
  const { primary, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTitleAlign: 'left',
          headerTitleStyle: {
            fontSize: 20,
            fontWeight: '700',
            color: colors.textPrimary,
            fontFamily: fonts.bold,
          },
          headerLeft: () => (
            <TouchableOpacity
              onPress={() => router.back()}
              style={{ marginLeft: 5, padding: 5 }}
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          ),
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/transactions')}
              style={{ marginRight: 5, padding: 5 }}
            >
              <Ionicons name="reader-outline" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          ),
        }}
      >
        <Stack.Screen name="index" options={{ title: 'All Services' }} />
        <Stack.Screen name="airtime" options={{ title: 'Airtime' }} />
        <Stack.Screen name="call-sub" options={{ title: 'Call Subscription' }} />
        <Stack.Screen name="data" options={{ title: 'Data Bundle' }} />
        <Stack.Screen name="cable" options={{ title: 'Cable TV' }} />
        <Stack.Screen name="electricity" options={{ title: 'Electricity' }} />
        <Stack.Screen name="exam" options={{ title: 'Exam PINs' }} />
        <Stack.Screen name="sms" options={{ title: 'Bulk SMS' }} />
        <Stack.Screen name="recharge-pin" options={{ title: 'Recharge Card' }} />
        <Stack.Screen name="data-card" options={{ title: 'Data Card' }} />
        <Stack.Screen name="airtime-swap" options={{ title: 'Airtime2Cash' }} />
        <Stack.Screen name="virtual-card" options={{ title: 'Virtual Card' }} />
        <Stack.Screen name="verification" options={{ title: 'Verification' }} />
        <Stack.Screen name="pricing" options={{ title: 'Pricing', headerShown: false }} />
        <Stack.Screen name="scheduler" options={{ title: 'Scheduler', headerShown: false }} />
        <Stack.Screen name="bulk" options={{ title: 'Bulk', headerShown: false }} />
        <Stack.Screen name="transfer" options={{ title: 'Withdraw', headerShown: false }} />
      </Stack>
    </View>
  );
}
