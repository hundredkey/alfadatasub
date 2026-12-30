import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeStore } from '../../store/useThemeStore';
import { useAuthStore } from '../../store/useAuthStore';
import { TAB_BAR_HEIGHT, SERVICES } from './constants';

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
}

export default function ClassicDashboard({
  user, colors, primary, secondary, recentTransactions,
  refreshing, onRefresh, formatCurrency, getNetworkLogo
}: DashboardProps) {
  const router = useRouter();
  const { fonts, isDarkMode } = useThemeStore();
  const [showBalance, setShowBalance] = useState(true);

  const classicStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1 },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatarBox: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    avatarInitial: { fontSize: 18, fontWeight: '800', fontFamily: fonts.extraBold },
    greeting: { fontSize: 12, fontWeight: '600', fontFamily: fonts.semiBold },
    name: { fontSize: 17, fontWeight: '700', fontFamily: fonts.bold },
    balanceSect: { marginBottom: 24 },
    balanceCard: { padding: 24, paddingTop: 32, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
    balanceLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6, fontFamily: fonts.semiBold },
    balanceAmount: { fontSize: 30, fontWeight: '800', fontFamily: fonts.extraBold },
    cashback: { fontSize: 13, fontWeight: '600', marginTop: 4, fontFamily: fonts.semiBold },
    actionsRow: { flexDirection: 'row', justifyContent: 'space-around', borderTopWidth: 1, paddingTop: 16 },
    actionItem: { alignItems: 'center', gap: 6 },
    actionIcon: { width: 42, height: 42, borderRadius: 12, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
    actionLabel: { fontSize: 12, fontWeight: '600', fontFamily: fonts.bold },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 12, alignItems: 'center' },
    sectionTitle: { fontSize: 16, fontWeight: '700', fontFamily: fonts.bold },
    seeAll: { fontSize: 13, fontWeight: '600', fontFamily: fonts.semiBold },
    serviceGrid: { marginHorizontal: 20, borderRadius: 16, borderWidth: 1, overflow: 'hidden', marginBottom: 24 },
    serviceRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, gap: 14 },
    serviceRowIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    serviceRowTitle: { flex: 1, fontSize: 15, fontWeight: '600', fontFamily: fonts.semiBold },
    txnCard: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, padding: 16, borderRadius: 16, borderWidth: 1 },
    txnDot: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    txnName: { fontSize: 14, fontWeight: '700', fontFamily: fonts.bold },
    txnDate: { fontSize: 12, marginTop: 2, fontFamily: fonts.regular },
    defServicesContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 10, borderRadius: 24, padding: 20, marginBottom: 24, shadowColor: '#000', shadowOpacity: 0.03, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10, elevation: 2 },
    defServiceItem: { width: '31%', alignItems: 'center', marginBottom: 20 },
    defIconBox: { width: 52, height: 52, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    defServiceTitle: { fontSize: 12, fontWeight: '500', textAlign: 'center', fontFamily: fonts.medium },
    txnWrap: {},
  });

  return (
    <SafeAreaView style={[classicStyles.safeArea, { backgroundColor: primary }]} edges={['top', 'left', 'right']}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + 20 }}
      >
        {/* Header */}
        <View style={[classicStyles.header, { backgroundColor: primary, borderBottomWidth: 0 }]}>
          <View style={classicStyles.headerLeft}>
            <View style={[classicStyles.avatarBox, { backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }]}>
              {useAuthStore.getState().localAvatarUri ? (
                <Image source={{ uri: useAuthStore.getState().localAvatarUri || '' }} style={{ width: '100%', height: '100%' }} />
              ) : (
                <Text style={[classicStyles.avatarInitial, { color: '#FFFFFF' }]}>{user?.name?.[0] || 'U'}</Text>
              )}
            </View>
            <View>
              <Text style={[classicStyles.greeting, { color: 'rgba(255,255,255,0.7)' }]}>Good day,</Text>
              <Text style={[classicStyles.name, { color: '#FFFFFF' }]}>{user?.name} {user?.surname}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => router.push('/pages/notifications')}>
            <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Balance Card (Classic with Gradient) */}
        <View style={classicStyles.balanceSect}>
          <LinearGradient
            colors={[primary, secondary || primary + 'DD']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[classicStyles.balanceCard, { borderColor: 'transparent' }]}
          >
            <View style={classicStyles.balanceRow}>
              <View>
                <Text style={[classicStyles.balanceLabel, { color: 'rgba(255,255,255,0.85)' }]}>Available Balance</Text>
                <Text style={[classicStyles.balanceAmount, { color: '#FFFFFF' }]}>
                  {showBalance ? `₦${formatCurrency(user?.wallet)}` : '₦ ••••••'}
                </Text>
                <Text style={[classicStyles.cashback, { color: '#A7F3D0' }]}>Cashback: ₦{formatCurrency(user?.cashback)}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
                <Ionicons name={showBalance ? 'eye-off-outline' : 'eye-outline'} size={22} color="rgba(255,255,255,0.85)" />
              </TouchableOpacity>
            </View>
            {/* Actions */}
            <View style={[classicStyles.actionsRow, { borderTopColor: 'rgba(255,255,255,0.2)' }]}>
              {[
                { icon: 'add', label: 'Fund' },
                { icon: 'paper-plane-outline', label: 'Transfer', route: '/services/transfer' },
                { icon: 'arrow-down-outline', label: 'History', route: '/transactions' },
              ].map((a, i) => (
                <TouchableOpacity key={i} style={classicStyles.actionItem} onPress={() => a.route && router.push(a.route as any)}>
                  <View style={[classicStyles.actionIcon, { backgroundColor: 'rgba(255,255,255,0.2)', borderColor: 'transparent' }]}>
                    <Ionicons name={a.icon as any} size={18} color="#FFFFFF" />
                  </View>
                  <Text style={[classicStyles.actionLabel, { color: '#FFFFFF' }]}>{a.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </LinearGradient>
        </View>

        {/* Services */}
        <View style={classicStyles.sectionHeader}>
          <Text style={[classicStyles.sectionTitle, { color: colors.textPrimary }]}>Services</Text>
          <TouchableOpacity onPress={() => router.push('/services' as any)}>
            <Text style={[classicStyles.seeAll, { color: isDarkMode ? '#FFFFFF' : primary }]}>See all</Text>
          </TouchableOpacity>
        </View>

        <View style={[classicStyles.defServicesContainer, { backgroundColor: colors.surface, marginHorizontal: 20 }]}>
          {SERVICES.map((s, i) => (
            <TouchableOpacity key={i} style={classicStyles.defServiceItem} onPress={() => router.push(s.route as any)}>
              <View style={[classicStyles.defIconBox, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : `${s.color}15` }]}>
                <Ionicons name={s.icon as any} size={28} color={isDarkMode ? '#FFFFFF' : s.color} />
              </View>
              <Text style={[classicStyles.defServiceTitle, { color: colors.textSecondary }]}>{s.title}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent */}
        <View style={classicStyles.sectionHeader}>
          <Text style={[classicStyles.sectionTitle, { color: colors.textPrimary }]}>Recent Transaction</Text>
          <TouchableOpacity onPress={() => router.push('/transactions')}>
            <Text style={[classicStyles.seeAll, { color: isDarkMode ? '#FFFFFF' : primary }]}>View all</Text>
          </TouchableOpacity>
        </View>

        {recentTransactions && recentTransactions.length > 0 ? (
          <View style={[classicStyles.txnWrap, { backgroundColor: colors.surface, marginHorizontal: 20, borderRadius: 16, borderColor: colors.border, borderWidth: 1, overflow: 'hidden' }]}>
            {recentTransactions.map((txn, idx) => (
              <TouchableOpacity
                key={txn.id || idx}
                style={[classicStyles.txnCard, { borderBottomWidth: idx === recentTransactions.length - 1 ? 0 : 1, borderBottomColor: colors.border, marginHorizontal: 0, borderRadius: 0, borderWidth: 0 }]}
                onPress={() => router.push({ pathname: '/pages/transaction-details', params: { data: txn.rawItem } } as any)}
                activeOpacity={0.7}
              >
                <View style={[classicStyles.txnDot, { backgroundColor: txn.isCredit ? '#10B98120' : '#EF444420' }]}>
                  <Ionicons name={txn.isCredit ? 'arrow-down' : 'arrow-up'} size={18} color={txn.isCredit ? '#10B981' : '#EF4444'} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[classicStyles.txnName, { color: colors.textPrimary }]}>{txn.type}</Text>
                  <Text style={[classicStyles.txnDate, { color: colors.textSecondary }]}>{txn.date}</Text>
                </View>
                <Text style={{ color: txn.isCredit ? '#10B981' : '#EF4444', fontWeight: '700', fontSize: 14, fontFamily: fonts.bold }}>
                  {txn.isCredit ? '+' : '-'}₦{txn.amount}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={[classicStyles.txnCard, { backgroundColor: colors.surface, borderColor: colors.border, marginHorizontal: 20 }]}>
            <Text style={[classicStyles.txnDate, { color: colors.textSecondary, fontFamily: fonts.regular }]}>No recent transactions.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});

