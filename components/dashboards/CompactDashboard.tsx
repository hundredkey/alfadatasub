import { Ionicons } from '@expo/vector-icons';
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

export default function CompactDashboard({
  user, colors, primary, secondary, recentTransactions,
  refreshing, onRefresh, formatCurrency, getNetworkLogo
}: DashboardProps) {
  const router = useRouter();
  const { fonts, isDarkMode } = useThemeStore();
  const [showBalance, setShowBalance] = useState(true);

  // Extract first 6 services for the Quick Services grid
  const quickServices = SERVICES.slice(0, 6);

  const compactStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    topBlueSection: {
      paddingTop: 16,
      paddingHorizontal: 20,
      paddingBottom: 24,
      borderBottomLeftRadius: 24,
      borderBottomRightRadius: 24,
    },

    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 24,
    },
    headerProfile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    avatarPlaceholder: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: '#FFFFFF',
      justifyContent: 'center',
      alignItems: 'center',
    },
    welcomeText: {
      fontSize: 13,
      color: 'rgba(255, 255, 255, 0.8)',
      marginBottom: 2,
      fontFamily: fonts.regular,
    },
    nameText: {
      fontSize: 16,
      fontWeight: '800',
      color: '#FFFFFF',
      fontFamily: fonts.extraBold,
    },
    cashbackPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#FFFFFF',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      gap: 6,
    },
    cashbackPillText: {
      fontSize: 13,
      fontWeight: '800',
      fontFamily: fonts.bold,
    },

    walletCardWrapper: {
      backgroundColor: 'rgba(255, 255, 255, 0.12)',
      borderRadius: 16,
      padding: 20,
    },
    walletCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    walletTitle: {
      fontSize: 14,
      color: 'rgba(255, 255, 255, 0.85)',
      fontFamily: fonts.medium,
    },
    walletAmount: {
      fontSize: 32,
      fontWeight: '800',
      color: '#FFFFFF',
      marginBottom: 24,
      letterSpacing: 2,
      fontFamily: fonts.extraBold,
    },
    walletActionsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 12,
    },
    walletBtn: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#FFFFFF',
      paddingVertical: 12,
      borderRadius: 24,
      gap: 8,
    },
    walletBtnText: {
      fontSize: 14,
      fontWeight: '700',
      fontFamily: fonts.bold,
    },

    quickServicesWrapper: {
      paddingHorizontal: 20,
      marginTop: 20,
    },
    quickServicesCard: {
      borderRadius: 16,
      padding: 20,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 12,
      elevation: 2,
    },
    quickTitle: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 16,
      fontFamily: fonts.bold,
    },
    quickGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-start',
      gap: 10,
    },
    quickGridItem: {
      width: '31%',
      aspectRatio: 1.1,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 4,
    },
    quickGridText: {
      fontSize: 12,
      fontWeight: '600',
      marginTop: 8,
      textAlign: 'center',
      fontFamily: fonts.semiBold,
    },

    txnsContainer: {
      paddingHorizontal: 20,
      marginTop: 24,
    },
    txnHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    txnSectionTitle: {
      fontSize: 15,
      fontWeight: '800',
      fontFamily: fonts.extraBold,
    },
    txnViewAll: {
      fontSize: 14,
      fontWeight: '700',
      fontFamily: fonts.bold,
    },

    txnList: {
      gap: 12,
    },
    txnCard: {
      flexDirection: 'row',
      padding: 16,
      borderRadius: 12,
      borderWidth: 1,
    },
    txnArrowColumn: {
      marginRight: 12,
      paddingTop: 2,
    },
    txnDetails: {
      flex: 1,
    },
    txnTitleText: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 6,
      fontFamily: fonts.bold,
    },
    txnRefText: {
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 6,
      fontFamily: fonts.semiBold,
    },
    txnDateText: {
      fontSize: 12,
      fontFamily: fonts.regular,
    },
    txnAmountColumn: {
      justifyContent: 'flex-end',
      alignItems: 'flex-end',
    },
    txnAmountText: {
      fontSize: 16,
      fontWeight: '800',
      fontFamily: fonts.extraBold,
    }
  });

  return (
    <SafeAreaView style={[compactStyles.safeArea, { backgroundColor: primary }]} edges={['top', 'left', 'right']}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + 20 }}
        bounces={false}
      >
        {/* Top Header Background */}
        <View style={[compactStyles.topBlueSection, { backgroundColor: primary }]}>

          {/* Header Row */}
          <View style={compactStyles.headerRow}>
            <View style={compactStyles.headerProfile}>
              <View style={[compactStyles.avatarPlaceholder, { overflow: 'hidden' }]}>
                {useAuthStore.getState().localAvatarUri ? (
                  <Image source={{ uri: useAuthStore.getState().localAvatarUri || '' }} style={{ width: '100%', height: '100%' }} />
                ) : (
                  <Ionicons name="person" size={24} color={primary} />
                )}
              </View>
              <View>
                <Text style={compactStyles.welcomeText}>Welcome back</Text>
                <Text style={compactStyles.nameText}>{user?.name?.split(' ')[0] || 'User'}</Text>
              </View>
            </View>

            <View style={compactStyles.cashbackPill}>
              <Ionicons name="gift" size={14} color={primary} />
              <Text style={[compactStyles.cashbackPillText, { color: primary }]}>₦{formatCurrency(user?.cashback)}</Text>
            </View>
          </View>

          {/* Wallet Balance Card */}
          <View style={compactStyles.walletCardWrapper}>
            <View style={compactStyles.walletCardTop}>
              <Text style={compactStyles.walletTitle}>Wallet Balance</Text>
              <TouchableOpacity onPress={() => setShowBalance(!showBalance)}>
                <Ionicons name={showBalance ? "eye-outline" : "eye-off-outline"} size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={compactStyles.walletAmount}>
              {showBalance ? `₦${formatCurrency(user?.wallet)}` : '••••••'}
            </Text>

            <View style={compactStyles.walletActionsRow}>
              <TouchableOpacity style={compactStyles.walletBtn} onPress={() => router.push('/pages/payment' as any)}>
                <Ionicons name="add" size={18} color={primary} />
                <Text style={[compactStyles.walletBtnText, { color: primary }]}>Fund Wallet</Text>
              </TouchableOpacity>

              <TouchableOpacity style={compactStyles.walletBtn} onPress={() => router.push('/services/transfer' as any)}>
                <Ionicons name="swap-horizontal" size={18} color={primary} />
                <Text style={[compactStyles.walletBtnText, { color: primary }]}>Transfer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Quick Services Outline Box */}
        <View style={compactStyles.quickServicesWrapper}>
          <View style={[compactStyles.quickServicesCard, { backgroundColor: colors.surface }]}>
            <Text style={[compactStyles.quickTitle, { color: colors.textSecondary }]}>Quick Services</Text>

            <View style={compactStyles.quickGrid}>
              {quickServices.map((srv, idx) => (
                <TouchableOpacity key={idx} style={[compactStyles.quickGridItem, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : `${primary}10` }]} onPress={() => router.push(srv.route as any)}>
                  <Ionicons name={srv.icon as any} size={28} color={isDarkMode ? '#FFFFFF' : primary} />
                  <Text style={[compactStyles.quickGridText, { color: isDarkMode ? '#FFFFFF' : primary }]}>{srv.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Transactions */}
        <View style={compactStyles.txnsContainer}>
          <View style={compactStyles.txnHeaderRow}>
            <Text style={[compactStyles.txnSectionTitle, { color: isDarkMode ? '#FFFFFF' : primary }]}>Transactions</Text>
            <TouchableOpacity onPress={() => router.push('/transactions')}>
              <Text style={[compactStyles.txnViewAll, { color: isDarkMode ? '#FFFFFF' : primary }]}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={compactStyles.txnList}>
            {recentTransactions && recentTransactions.length > 0 ? (
              recentTransactions.map((txn, idx) => (
                <TouchableOpacity
                  key={txn.id || idx}
                  style={[compactStyles.txnCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => router.push({ pathname: '/pages/transaction-details', params: { data: txn.rawItem } } as any)}
                  activeOpacity={0.7}
                >
                  {/* Arrow Indicator */}
                  <View style={compactStyles.txnArrowColumn}>
                    <Ionicons name={txn.isCredit ? 'arrow-down' : 'arrow-up'} size={18} color={txn.isCredit ? '#10B981' : '#EF4444'} />
                  </View>

                  {/* Details */}
                  <View style={compactStyles.txnDetails}>
                    <Text style={[compactStyles.txnTitleText, { color: colors.textPrimary }]} numberOfLines={1}>{txn.type}</Text>

                    {/* The design shows a ref/phone line, we fall back to status if ref isn't available */}
                    <Text style={[compactStyles.txnRefText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {txn.status}
                    </Text>

                    <Text style={[compactStyles.txnDateText, { color: colors.textSecondary }]}>{txn.date}</Text>
                  </View>

                  {/* Amount */}
                  <View style={compactStyles.txnAmountColumn}>
                    <Text style={[compactStyles.txnAmountText, { color: txn.isCredit ? '#10B981' : '#EF4444' }]}>
                      {txn.isCredit ? '+' : '-'}₦{txn.amount.replace('₦', '')}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <Text style={{ textAlign: 'center', marginTop: 20, color: colors.textSecondary, fontFamily: fonts.regular }}>No transactions found</Text>
            )}
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});

