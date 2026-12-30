import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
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

export default function MinimalDashboard({
  user, colors, primary, secondary, recentTransactions,
  refreshing, onRefresh, formatCurrency, getNetworkLogo
}: DashboardProps) {
  const router = useRouter();
  const { fonts, isDarkMode } = useThemeStore();
  const [showBalance, setShowBalance] = useState(true);

  const minimalStyles = StyleSheet.create({
    container: { flex: 1 },
    topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight! + 20 : 60, paddingHorizontal: 24, paddingBottom: 20 },
    profileBox: { flexDirection: 'row', alignItems: 'center' },
    avatar: { width: 48, height: 48, borderRadius: 24, marginRight: 12 },
    greeting: { fontSize: 13, marginBottom: 2, fontFamily: fonts.regular },
    name: { fontSize: 24, fontWeight: '800', fontFamily: fonts.extraBold },
    notifWrap: { width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10, elevation: 2 },
    notifDot: { position: 'absolute', top: 12, right: 12, width: 8, height: 8, backgroundColor: '#EF4444', borderRadius: 4, borderWidth: 1.5 },

    heroCardGrad: { borderRadius: 32, padding: 24, marginHorizontal: 20, shadowColor: '#000', shadowOpacity: 0.15, shadowOffset: { width: 0, height: 8 }, shadowRadius: 20, elevation: 6 },
    balanceCenter: { alignItems: 'center', marginTop: 12, marginBottom: 24 },
    cashbackPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6, marginTop: 12 },
    cashbackText: { color: '#A7F3D0', fontSize: 13, fontWeight: '700', fontFamily: fonts.bold },
    balanceLabelGrad: { color: 'rgba(255, 255, 255, 0.85)', fontSize: 13, fontWeight: '600', marginBottom: 8, fontFamily: fonts.semiBold },
    balanceAmountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    balanceAmountGrad: { color: '#FFFFFF', fontSize: 38, fontWeight: '800', letterSpacing: -1, fontFamily: fonts.extraBold },

    heroActionsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, marginTop: 4 },
    heroActionItem: { alignItems: 'center', flex: 1 },
    heroActionIconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
    heroActionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', fontFamily: fonts.bold },

    bottomSection: { paddingHorizontal: 24, paddingTop: 24 },

    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    sectionTitle: { fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold },
    seeAll: { fontSize: 13, fontWeight: '600', fontFamily: fonts.semiBold },

    defServicesContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 10, marginBottom: 16 },
    defServiceItem: { width: '31%', alignItems: 'center', marginBottom: 20 },
    defIconBox: { width: 50, height: 50, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    defServiceTitle: { fontSize: 11, fontWeight: '600', textAlign: 'center', fontFamily: fonts.medium },

    txnCard: { borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    txnIconWrap: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.03, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 1 },
    txnDetails: { flex: 1, marginLeft: 14 },
    txnName: { fontSize: 15, fontWeight: '700', marginBottom: 4, fontFamily: fonts.bold },
    txnDate: { fontSize: 12, fontWeight: '500', fontFamily: fonts.regular },
    txnAmountWrap: { alignItems: 'flex-end' },
    txnAmount: { fontSize: 15, fontWeight: '800', marginBottom: 4, fontFamily: fonts.extraBold },
    txnSub: { fontSize: 11, fontWeight: '500', fontFamily: fonts.regular }
  });

  return (
    <View style={[minimalStyles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + 20 }}
        bounces={false}
      >
        {/* Header */}
        <View style={minimalStyles.topHeader}>
          <View style={minimalStyles.profileBox}>
            <View style={[minimalStyles.avatar, { backgroundColor: colors.inputBg, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }]}>
              {useAuthStore.getState().localAvatarUri ? (
                <Image source={{ uri: useAuthStore.getState().localAvatarUri || '' }} style={{ width: '100%', height: '100%' }} />
              ) : (
                <Ionicons name="person" size={24} color={colors.textSecondary} />
              )}
            </View>
            <View>
              <Text style={[minimalStyles.greeting, { color: colors.textSecondary }]}>Good Morning,</Text>
              <Text style={[minimalStyles.name, { color: colors.textPrimary }]}>{user?.name || 'User'} 👋</Text>
            </View>
          </View>
          <TouchableOpacity style={[minimalStyles.notifWrap, { backgroundColor: colors.surface }]} onPress={() => router.push('/pages/notifications')}>
            <Ionicons name="notifications-outline" size={24} color={colors.textPrimary} />
            <View style={[minimalStyles.notifDot, { borderColor: colors.surface }]} />
          </TouchableOpacity>
        </View>

        {/* Gradient Hero Card: Balance + Actions */}
        <LinearGradient
          colors={[primary, secondary || primary + 'DD']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={minimalStyles.heroCardGrad}
        >
          {/* Balance */}
          <View style={minimalStyles.balanceCenter}>
            <Text style={minimalStyles.balanceLabelGrad}>Available Balance</Text>
            <View style={minimalStyles.balanceAmountRow}>
              <Text style={minimalStyles.balanceAmountGrad}>
                {showBalance ? `₦ ${formatCurrency(user?.wallet)}` : '₦ ••••••'}
              </Text>
              <TouchableOpacity onPress={() => setShowBalance(!showBalance)} style={{ marginLeft: 8 }}>
                <Ionicons name={showBalance ? 'eye-off-outline' : 'eye-outline'} size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <View style={minimalStyles.cashbackPill}>
              <Ionicons name="sparkles" size={14} color="#A7F3D0" />
              <Text style={minimalStyles.cashbackText}>+₦{formatCurrency(user?.cashback)} Cashback</Text>
            </View>
          </View>

          {/* Quick Actions in a clean 3-column layout */}
          <View style={minimalStyles.heroActionsRow}>
            <TouchableOpacity style={minimalStyles.heroActionItem} onPress={() => router.push('/pages/payment' as any)}>
              <View style={minimalStyles.heroActionIconWrap}>
                <Ionicons name="wallet" size={24} color="#FFFFFF" />
              </View>
              <Text style={minimalStyles.heroActionText}>Add Money</Text>
            </TouchableOpacity>

            <TouchableOpacity style={minimalStyles.heroActionItem} onPress={() => router.push('/services/data' as any)}>
              <View style={minimalStyles.heroActionIconWrap}>
                <Ionicons name="wifi" size={24} color="#FFFFFF" />
              </View>
              <Text style={minimalStyles.heroActionText}>Buy Data</Text>
            </TouchableOpacity>

            <TouchableOpacity style={minimalStyles.heroActionItem} onPress={() => router.push('/services/airtime' as any)}>
              <View style={minimalStyles.heroActionIconWrap}>
                <Ionicons name="cellular-outline" size={24} color="#FFFFFF" />
              </View>
              <Text style={minimalStyles.heroActionText}>Buy Airtime</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* BOTTOM SECTION */}
        <View style={minimalStyles.bottomSection}>

          {/* Services Grid */}
          <View style={minimalStyles.sectionHeader}>
            <Text style={[minimalStyles.sectionTitle, { color: colors.textPrimary }]}>Services</Text>
            <TouchableOpacity onPress={() => router.push('/services' as any)}>
              <Text style={[minimalStyles.seeAll, { color: isDarkMode ? '#FFFFFF' : primary }]}>See All</Text>
            </TouchableOpacity>
          </View>
          <View style={minimalStyles.defServicesContainer}>
            {SERVICES.map((s, i) => (
              <TouchableOpacity key={i} style={minimalStyles.defServiceItem} onPress={() => router.push(s.route as any)}>
                <View style={[minimalStyles.defIconBox, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : `${primary}15` }]}>
                  <Ionicons name={s.icon as any} size={24} color={isDarkMode ? '#FFFFFF' : primary} />
                </View>
                <Text style={[minimalStyles.defServiceTitle, { color: colors.textSecondary }]}>{s.title}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Recent */}
          <View style={minimalStyles.sectionHeader}>
            <Text style={[minimalStyles.sectionTitle, { color: colors.textPrimary }]}>Recent</Text>
            <TouchableOpacity onPress={() => router.push('/transactions')}>
              <Text style={[minimalStyles.seeAll, { color: isDarkMode ? '#FFFFFF' : primary }]}>See All</Text>
            </TouchableOpacity>
          </View>

          {recentTransactions && recentTransactions.length > 0 ? (
            recentTransactions.map((txn, idx) => (
              <TouchableOpacity
                key={txn.id || idx}
                style={[minimalStyles.txnCard, { backgroundColor: colors.surface }]}
                onPress={() => router.push({ pathname: '/pages/transaction-details', params: { data: txn.rawItem } } as any)}
                activeOpacity={0.7}
              >
                <View style={[minimalStyles.txnIconWrap, { backgroundColor: colors.background }]}>
                  {getNetworkLogo(txn.type) ? (
                    <Image source={getNetworkLogo(txn.type)} style={{ width: 22, height: 22 }} resizeMode="contain" />
                  ) : (
                    <Ionicons name="swap-horizontal" size={20} color={colors.textPrimary} />
                  )}
                </View>
                <View style={minimalStyles.txnDetails}>
                  <Text style={[minimalStyles.txnName, { color: colors.textPrimary }]} numberOfLines={1}>{txn.type}</Text>
                  <Text style={[minimalStyles.txnDate, { color: colors.textSecondary }]}>{txn.date}</Text>
                </View>
                <View style={minimalStyles.txnAmountWrap}>
                  <Text style={[minimalStyles.txnAmount, { color: txn.isCredit ? '#10B981' : colors.textPrimary }]}>
                    {txn.isCredit ? '+' : '-'}₦{txn.amount}
                  </Text>
                  <Text style={[minimalStyles.txnSub, { color: colors.textSecondary }]}>{txn.status}</Text>
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={[minimalStyles.txnCard, { backgroundColor: colors.surface }]}>
              <Text style={[minimalStyles.txnDate, { color: colors.textSecondary, fontFamily: fonts.regular }]}>No recent transactions</Text>
            </View>
          )}

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});

