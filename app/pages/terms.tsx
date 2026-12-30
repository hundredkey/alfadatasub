import { View, Text, StyleSheet, Platform, StatusBar, ScrollView, TouchableOpacity } from 'react-native';
import { Config } from '../../constants/Config';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/useThemeStore';
import { SafeAreaView } from 'react-native-safe-area-context';


export default function TermsScreen() {
  const router = useRouter();
  const { getColors, primary } = useThemeStore();
  const colors = getColors();

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>Legal Agreement</Text>
      <Text style={[styles.lastUpdated, { color: colors.textSecondary }]}>Last Updated: June 15, 2024</Text>

      <Section title="1. Overview" content={`By accessing and using this ${Config.APP_NAME} platform, you agree to comply with and be bound by the following terms and conditions of use. Our platform provides digital utility payment services including data, airtime, and bill payments.`} />

      <Section title="2. Account Security" content="You are responsible for maintaining the confidentiality of your account password and transaction PIN. All transactions performed through your account are your responsibility." />

      <Section title="3. Refund Policy" content="All successful transactions for digital products (data, airtime) are non-refundable. Please double-check beneficiary numbers before proceeding. Refunds are only initiated for failed transactions where funds were debited." />

      <Section title="4. Service Availability" content="While we strive for 100% uptime, some services may be temporarily unavailable due to network provider maintenance. We are not liable for delays caused by third-party service providers." />

      <Section title="5. Privacy" content="We take your privacy seriously. Your personal information is encrypted and never shared with unauthorized third parties. We only collect data necessary to provide and improve our services." />

      <Section title="6. Prohibited Use" content="You may not use this platform for any illegal activities, including money laundering or fraudulent transactions. We reserve the right to suspend accounts suspected of suspicious activity." />
    </ScrollView>
  );
}

const Section = ({ title, content }: { title: string, content: string }) => {
  const { getColors, primary } = useThemeStore();
  const colors = getColors();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: primary }]}>{title}</Text>
      <Text style={[styles.sectionContent, { color: colors.textPrimary }]}>{content}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  backBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  container: { padding: 24 },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  lastUpdated: { fontSize: 13, fontWeight: '600', marginBottom: 32 },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  sectionContent: { fontSize: 15, lineHeight: 24, fontWeight: '500' },
});
