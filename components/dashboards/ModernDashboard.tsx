import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Dimensions,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useThemeStore } from '../../store/useThemeStore';
import { SERVICES, TAB_BAR_HEIGHT } from './constants';

interface DashboardProps {
  user: any;
  colors: any;
  primary: string;
  secondary: string;
  recentTransactions: any[];
  refreshing: boolean;
  onRefresh: () => void;
  formatCurrency: (v: any) => string;
  getNetworkLogo: (t: string) => any;
  isDarkMode: boolean;
}

export default function ModernDashboard({
  user, colors, primary, secondary, recentTransactions,
  refreshing, onRefresh, formatCurrency, getNetworkLogo, isDarkMode
}: DashboardProps) {
  const router = useRouter();
  const { fonts } = useThemeStore();
  const [showBalance, setShowBalance] = useState(true);
  const balanceParts = formatCurrency(user?.wallet).split('.');

  const dashboardStyles = StyleSheet.create({
    mainContainer: { flex: 1 },
    headerContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingTop: Platform.OS === 'ios' ? 60 : 40,
      marginBottom: 30,
    },
    welcomeLabel: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, fontFamily: fonts.semiBold },
    userName: { fontSize: 24, fontWeight: '900', marginTop: 2, letterSpacing: -0.5, fontFamily: fonts.extraBold },
    notifCircle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
    notifIndicator: { position: 'absolute', top: 14, right: 14, width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#FFF' },
    balanceSection: { paddingHorizontal: 20, marginBottom: 30 },
    balanceCard: { borderRadius: 32, padding: 24, overflow: 'hidden' },
    balanceWrapper: { marginBottom: 24 },
    walletLabel: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, fontFamily: fonts.bold },
    balanceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
    currencySymbol: { fontSize: 24, fontWeight: '800', marginRight: 4, marginTop: 4, fontFamily: fonts.bold },
    balanceText: { fontSize: 38, fontWeight: '900', letterSpacing: -1, fontFamily: fonts.extraBold },
    decimalText: { fontSize: 24, fontWeight: '800', fontFamily: fonts.bold },
    eyeToggle: { marginLeft: 12, padding: 8 },
    actionGrid: { flexDirection: 'row', justifyContent: 'space-between' },
    actionItem: { alignItems: 'center', gap: 8 },
    actionIconBox: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    actionLabel: { fontSize: 12, fontWeight: '800', fontFamily: fonts.bold },
    contentSection: { paddingHorizontal: 24 },
    sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    sectionHeading: { fontSize: 18, fontWeight: '900', fontFamily: fonts.extraBold },
    servicesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 36 },
    serviceCard: {
      width: (Dimensions.get('window').width - 68) / 3,
      paddingVertical: 18,
      paddingHorizontal: 10,
      borderRadius: 24,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    serviceIconCircle: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
    serviceName: { fontSize: 11, fontWeight: '700', textAlign: 'center', fontFamily: fonts.bold },
    activityContainer: { gap: 12 },
    activityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 16,
      borderRadius: 20,
      borderWidth: 1,
      gap: 14,
    },
    txnTypeIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    txnTitle: { fontSize: 15, fontWeight: '700', fontFamily: fonts.bold },
    txnTime: { fontSize: 12, marginTop: 2, fontFamily: fonts.regular },
    txnValue: { fontSize: 16, fontWeight: '900', fontFamily: fonts.extraBold },
    emptyState: { alignItems: 'center', padding: 40 },
  });

  return (
    <View style={[dashboardStyles.mainContainer, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={primary} />}
      >
        {/* Elegant Header */}
        <View style={dashboardStyles.headerContainer}>
          <View>
            <Text style={[dashboardStyles.welcomeLabel, { color: colors.textSecondary }]}>Welcome back,</Text>
            <Text style={[dashboardStyles.userName, { color: colors.textPrimary }]}>{user?.name} {user?.surname}</Text>
          </View>
          <TouchableOpacity style={[dashboardStyles.notifCircle, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => router.push('/pages/notifications')}>
            <Ionicons name="notifications-outline" size={22} color={colors.textPrimary} />
            <View style={dashboardStyles.notifIndicator} />
          </TouchableOpacity>
        </View>

        {/* Balance Section Card */}
        <View style={dashboardStyles.balanceSection}>
          <LinearGradient
            colors={[primary, secondary]}
            style={dashboardStyles.balanceCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={dashboardStyles.balanceWrapper}>
              <Text style={[dashboardStyles.walletLabel, { color: 'rgba(255,255,255,0.7)' }]}>Total Wallet Balance</Text>
              <View style={dashboardStyles.balanceRow}>
                <Text style={[dashboardStyles.currencySymbol, { color: '#FFF' }]}>₦</Text>
                <Text style={[dashboardStyles.balanceText, { color: '#FFF' }]}>
                  {showBalance ? balanceParts[0] : '••••••'}
                  {showBalance && <Text style={[dashboardStyles.decimalText, { color: 'rgba(255,255,255,0.6)' }]}>.{balanceParts[1]}</Text>}
                </Text>
                <TouchableOpacity onPress={() => setShowBalance(!showBalance)} style={dashboardStyles.eyeToggle}>
                  <Ionicons name={showBalance ? 'eye-outline' : 'eye-off-outline'} size={20} color="rgba(255,255,255,0.8)" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Actions Row Integrated */}
            <View style={dashboardStyles.actionGrid}>
              {[
                { label: 'Add Money', icon: 'add-outline', color: primary, route: '/pages/payment' },
                { label: 'Send', icon: 'send-outline', color: '#10B981', route: '/services/transfer' },
                { label: 'History', icon: 'time-outline', color: '#F59E0B', route: '/transactions' },
                { label: 'Support', icon: 'chatbubble-ellipses-outline', color: '#EC4899', route: '/pages/help' },
              ].map((action, i) => (
                <TouchableOpacity key={i} style={dashboardStyles.actionItem} onPress={() => router.push(action.route as any)}>
                  <View style={[dashboardStyles.actionIconBox, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
                    <Ionicons name={action.icon as any} size={22} color="#FFF" />
                  </View>
                  <Text style={[dashboardStyles.actionLabel, { color: '#FFF' }]}>{action.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </LinearGradient>
        </View>

        {/* Services Showcase */}
        <View style={dashboardStyles.contentSection}>
          <View style={dashboardStyles.sectionTitleRow}>
            <Text style={[dashboardStyles.sectionHeading, { color: colors.textPrimary }]}>Quick Services</Text>
            <TouchableOpacity onPress={() => router.push('/services')}>
              <Text style={{ color: isDarkMode ? '#FFFFFF' : primary, fontWeight: '700', fontSize: 13, fontFamily: fonts.bold }}>See More</Text>
            </TouchableOpacity>
          </View>

          <View style={dashboardStyles.servicesGrid}>
            {SERVICES.map((s, i) => (
              <TouchableOpacity
                key={i}
                style={[dashboardStyles.serviceCard, { backgroundColor: colors.background, borderColor: colors.border }]}
                onPress={() => router.push(s.route as any)}
              >
                <View style={[dashboardStyles.serviceIconCircle, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : `${s.color}15` }]}>
                  <Ionicons name={s.icon as any} size={24} color={isDarkMode ? '#FFFFFF' : s.color} />
                </View>
                <Text style={[dashboardStyles.serviceName, { color: colors.textPrimary }]} numberOfLines={1}>{s.title}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Activity Section */}
          <View style={dashboardStyles.sectionTitleRow}>
            <Text style={[dashboardStyles.sectionHeading, { color: colors.textPrimary }]}>Recent Activity</Text>
          </View>

          <View style={dashboardStyles.activityContainer}>
            {recentTransactions && recentTransactions.length > 0 ? (
              recentTransactions.map((txn, idx) => (
                <TouchableOpacity
                  key={txn.id || idx}
                  style={[dashboardStyles.activityRow, { backgroundColor: colors.background, borderColor: colors.border }]}
                  onPress={() => router.push({ pathname: '/pages/transaction-details', params: { data: txn.rawItem } } as any)}
                >
                  <View style={[dashboardStyles.txnTypeIcon, { backgroundColor: txn.isCredit ? '#10B98115' : '#EF444415' }]}>
                    <Ionicons name={txn.isCredit ? 'arrow-down' : 'arrow-up'} size={18} color={txn.isCredit ? '#10B981' : '#EF4444'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[dashboardStyles.txnTitle, { color: colors.textPrimary }]} numberOfLines={1}>{txn.type}</Text>
                    <Text style={[dashboardStyles.txnTime, { color: colors.textSecondary }]}>{txn.date}</Text>
                  </View>
                  <Text style={[dashboardStyles.txnValue, { color: txn.isCredit ? '#10B981' : colors.textPrimary }]}>
                    {txn.isCredit ? '+' : '-'}₦{txn.amount}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <View style={dashboardStyles.emptyState}>
                <Text style={{ color: colors.textSecondary, fontFamily: fonts.regular }}>No transactions yet.</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});

