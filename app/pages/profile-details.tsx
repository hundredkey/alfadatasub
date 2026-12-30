import { View, Text, StyleSheet, Platform, StatusBar, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Config } from '../../constants/Config';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import { SafeAreaView } from 'react-native-safe-area-context';


export default function ProfileDetailsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { getColors, primary } = useThemeStore();
  const colors = getColors();

  if (!user) return null;

  return (

    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <InfoItem label="First Name" value={user.name} icon="person-outline" />
        <InfoItem label="Surname" value={user.surname} icon="person-outline" />
        <InfoItem label="Email Address" value={user.email} icon="mail-outline" />
        <InfoItem label="Phone Number" value={user.phone} icon="call-outline" />
        <InfoItem label="Registration Link" value={`${Config.REF_LINK_BASE}${user.id}`} icon="share-social-outline" last />
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <InfoItem label="Wallet Balance" value={`₦${Number(user.wallet).toLocaleString()}`} icon="wallet-outline" />
        <InfoItem label="Cashback Balance" value={`₦${Number(user.cashback).toLocaleString()}`} icon="gift-outline" last />
      </View>

      <Text style={[styles.note, { color: colors.textSecondary }]}>If you need to update any of this information, please contact our support team.</Text>
    </ScrollView>
  );
}

const InfoItem = ({ label, value, icon, last }: { label: string, value: string, icon: any, last?: boolean }) => {
  const { getColors, primary } = useThemeStore();
  const colors = getColors();
  return (
    <View style={[styles.infoItem, !last && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
      <View style={[styles.infoIcon, { backgroundColor: primary + '10' }]}>
        <Ionicons name={icon} size={20} color={primary} />
      </View>
      <View style={styles.infoContent}>
        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
        <Text style={[styles.infoValue, { color: colors.textPrimary }]}>{value}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  backBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  container: { padding: 24 },
  profileHero: { alignItems: 'center', marginBottom: 32 },
  avatar: { width: 100, height: 100, borderRadius: 50, marginBottom: 16 },
  profileName: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  kycStatus: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  kycText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  card: { padding: 8, borderRadius: 24, marginBottom: 20, elevation: 1, shadowColor: '#000', shadowOpacity: 0.02, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8 },
  infoItem: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  infoIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  infoValue: { fontSize: 15, fontWeight: '700' },
  note: { textAlign: 'center', fontSize: 13, color: '#9CA3AF', marginTop: 10, lineHeight: 20 },
});
