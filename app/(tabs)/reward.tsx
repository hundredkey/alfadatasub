import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import ReferralCampaignCard from '../../components/ReferralCampaignCard';
import { Config } from '../../constants/Config';
import { useAlertStore } from '../../store/useAlertStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import { runWithoutAppLock } from '../../utils/appLockGuard';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ReferredUser {
  id: number | string;
  name?: string | null;
  email?: string | null;
  created_at?: string | null;
  transaction_count?: number | null;
}

interface ReferralReward {
  referred_id?: number | string;
  referred_email?: string | null;
  referred_name?: string | null;
  recipient_type?: string | null;
  trigger_type?: string | null;
  amount?: string | number | null;
  transaction_ref?: string | null;
  created_at?: string | null;
}

interface ReferralResponse {
  referral_code?: string | null;
  is_custom_code?: boolean;
  effective_referral_code?: string | null;
  referral_link?: string | null;
  count?: number | null;
  total_referrals?: number | null;
  total_reward_amount?: number | string | null;
  referrals?: ReferredUser[];
  rewards?: ReferralReward[];
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const normalized = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTriggerLabel(trigger?: string | null): string {
  if (!trigger) return 'Referral Reward';
  return trigger
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function RewardScreen() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const { primary, secondary, isDarkMode, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [isLoadingReferral, setIsLoadingReferral] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [hasCheckedIn, setHasCheckedIn] = useState(false);
  const [referralData, setReferralData] = useState<ReferralResponse | null>(null);
  const [activeRefTab, setActiveRefTab] = useState<'referrals' | 'rewards'>('referrals');
  const [campaignRefreshKey, setCampaignRefreshKey] = useState(0);

  const fetchReferralDetails = useCallback(async () => {
    try {
      const res = await apiClient.get('/referral');
      const payload = res.data?.data && typeof res.data.data === 'object' ? res.data.data : res.data;
      setReferralData(payload || null);
    } catch (err) {
      console.log('Error fetching referral data', err);
    } finally {
      setIsLoadingReferral(false);
    }
  }, []);

  useEffect(() => {
    fetchReferralDetails();
  }, [fetchReferralDetails]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setCampaignRefreshKey((k) => k + 1);
    try {
      await Promise.all([
        fetchReferralDetails(),
        apiClient.get('/get-user').then((r) => setUser(r.data)).catch(() => {}),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [fetchReferralDetails, setUser]);

  const displayCode =
    referralData?.effective_referral_code ||
    referralData?.referral_code ||
    user?.referral_code ||
    (user?.id != null ? String(user.id) : '');

  const isCustomCode = Boolean(referralData?.is_custom_code);

  const shareLink =
    referralData?.referral_link ||
    (displayCode ? `${Config.REF_LINK_BASE}${displayCode}` : Config.REF_LINK_BASE);

  const totalReferrals =
    referralData?.total_referrals ??
    referralData?.count ??
    user?.referral_count ??
    0;

  const totalRewardAmount = Number(referralData?.total_reward_amount ?? 0);
  const referredUsers = Array.isArray(referralData?.referrals) ? referralData.referrals : [];
  const referralRewards = Array.isArray(referralData?.rewards) ? referralData.rewards : [];

  const copyToClipboard = async (text: string, msg = 'Copied to clipboard!') => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    showAlert({ title: 'Copied!', message: msg, type: 'success' });
  };

  const handleShare = async () => {
    const codeText = displayCode || '---';
    const shareMessage = `Join me on ${Config.APP_NAME} and get amazing rewards! Use my referral code: ${codeText}\n\nRegister here: ${shareLink}`;
    try {
      await runWithoutAppLock(() => Share.share({ message: shareMessage, url: shareLink }));
    } catch (error) {
      console.log('Sharing error', error);
    }
  };

  const handleDailyCheckin = async () => {
    if (hasCheckedIn) {
      showAlert({
        title: 'Already Claimed',
        message: 'You have already claimed your daily reward today. Come back tomorrow!',
        type: 'info',
      });
      return;
    }

    setIsCheckingIn(true);
    try {
      const res = await apiClient.post('/daily-checkin');
      showAlert({
        title: res.data?.title || 'Success! 🎉',
        message: res.data?.message || "You've earned daily cashback!",
        type: 'success',
      });
      setHasCheckedIn(true);
      const userRes = await apiClient.get('/get-user');
      setUser(userRes.data);
    } catch {
      showAlert({
        title: 'Check-in',
        message: 'You are not eligible for check-in reward. Check back later.',
        type: 'error',
      });
    } finally {
      setIsCheckingIn(false);
    }
  };

  const handleWithdrawCashback = async () => {
    if (Number(user?.cashback || 0) < 5) {
      showAlert({
        title: 'Minimum Amount',
        message: 'You need at least ₦5 in cashback to withdraw to your main wallet.',
        type: 'warning',
      });
      return;
    }
    router.push('/pages/withdraw-cashback');
  };

  const rewardStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    container: { padding: 20, paddingBottom: 100 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    title: { fontSize: 26, fontWeight: '900', fontFamily: fonts.extraBold },
    historyBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 6 },
    historyText: { fontWeight: '700', fontSize: 13, fontFamily: fonts.bold },
    balanceGrid: { marginBottom: 24 },
    balCard: { borderRadius: 28, padding: 24, elevation: 4, shadowColor: '#000', shadowOpacity: 0.15, shadowOffset: { width: 0, height: 6 }, shadowRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 20 },
    balIconWrap: { width: 60, height: 60, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
    balLabel: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', color: 'rgba(255,255,255,0.85)', marginBottom: 4, fontFamily: fonts.bold },
    balValue: { color: '#FFF', fontSize: 32, fontWeight: '900', marginBottom: 12, fontFamily: fonts.extraBold },
    withdrawBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, alignSelf: 'flex-start' },
    balAction: { color: '#FFF', fontSize: 13, fontWeight: '800', fontFamily: fonts.extraBold },
    checkinCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 24, borderWidth: 1, marginBottom: 20, gap: 14 },
    checkinIconBox: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    checkinTitle: { fontSize: 16, fontWeight: '800', marginBottom: 2, fontFamily: fonts.bold },
    checkinSub: { fontSize: 12, fontWeight: '500', fontFamily: fonts.regular },
    checkinBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
    checkinBtnText: { color: '#FFF', fontWeight: '800', fontSize: 13, fontFamily: fonts.bold },
    rewardSection: { borderRadius: 28, padding: 24, marginBottom: 24, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
    secIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    secTitle: { fontSize: 18, fontWeight: '900', fontFamily: fonts.extraBold },
    secDesc: { fontSize: 13, lineHeight: 18, fontWeight: '500', marginBottom: 20, fontFamily: fonts.regular, color: colors.textSecondary },
    refCodeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 18, borderWidth: 1, marginBottom: 12, backgroundColor: '#F8FAFC', borderColor: '#F1F5F9' },
    refLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
    refLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', color: '#94A3B8', fontFamily: fonts.bold },
    customBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
    customBadgeText: { fontSize: 10, fontWeight: '800', fontFamily: fonts.bold },
    refCode: { fontSize: 20, fontWeight: '900', letterSpacing: 1, fontFamily: fonts.extraBold },
    copyIconBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF', elevation: 1 },
    refLinkBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, marginBottom: 20, gap: 10 },
    refLinkText: { flex: 1, fontSize: 12, fontFamily: fonts.medium },
    statsRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
    statBox: { flex: 1, backgroundColor: '#F8FAFC', padding: 18, borderRadius: 18, alignItems: 'center', borderWidth: 1, borderColor: '#F1F5F9' },
    statValue: { fontSize: 22, fontWeight: '900', marginBottom: 2, fontFamily: fonts.extraBold },
    statName: { fontSize: 12, fontWeight: '600', color: '#64748B', fontFamily: fonts.bold, textAlign: 'center' },
    shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 54, borderRadius: 16 },
    shareBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800', fontFamily: fonts.extraBold },
    cashbackGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginTop: 10 },
    cashbackCard: { width: (SCREEN_WIDTH - 52) / 2, padding: 16, borderRadius: 20, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    cashbackIconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    cashbackCardLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginBottom: 2, fontFamily: fonts.bold, color: colors.textSecondary },
    cashbackCardVal: { fontSize: 12, fontWeight: '700', fontFamily: fonts.regular },
    referBulletPoints: { marginBottom: 20, gap: 12 },
    bulletRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
    bullet: { width: 6, height: 6, borderRadius: 3 },
    bulletText: { fontSize: 13, lineHeight: 18, fontWeight: '500', flex: 1, fontFamily: fonts.regular, color: colors.textSecondary },
    listTabRow: { flexDirection: 'row', borderRadius: 14, padding: 4, marginBottom: 16, gap: 6 },
    listTabBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    listTabText: { fontSize: 13, fontWeight: '700', fontFamily: fonts.bold },
    itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, borderBottomWidth: 1 },
    avatarCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontSize: 15, fontWeight: '800', fontFamily: fonts.bold },
    itemTitle: { fontSize: 14, fontWeight: '700', fontFamily: fonts.semiBold },
    itemSub: { fontSize: 12, fontFamily: fonts.regular, marginTop: 2 },
    itemMeta: { fontSize: 11, fontFamily: fonts.regular, marginTop: 2 },
    txnBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
    txnBadgeText: { fontSize: 11, fontWeight: '700', fontFamily: fonts.bold },
    rewardAmt: { fontSize: 14, fontWeight: '800', fontFamily: fonts.bold, color: '#10B981' },
    emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 28, gap: 8 },
    emptyText: { fontSize: 13, fontFamily: fonts.regular, textAlign: 'center' },
  });

  const cashback = Number(user?.cashback || 0);

  return (
    <SafeAreaView style={[rewardStyles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={rewardStyles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={primary} colors={[primary]} />
        }
      >
        <View style={rewardStyles.header}>
          <Text style={[rewardStyles.title, { color: colors.textPrimary }]}>Rewards</Text>
          <TouchableOpacity
            style={[rewardStyles.historyBtn, { backgroundColor: primary + '15' }]}
            onPress={() => router.push({ pathname: '/transactions', params: { search: 'cashback' } } as any)}
          >
            <Ionicons name="gift-outline" size={20} color={primary} />
            <Text style={[rewardStyles.historyText, { color: primary }]}>History</Text>
          </TouchableOpacity>
        </View>

        {/* Balance Overview */}
        <View style={rewardStyles.balanceGrid}>
          <LinearGradient colors={[primary, secondary]} style={rewardStyles.balCard} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View style={rewardStyles.balIconWrap}>
              <Ionicons name="wallet-outline" size={24} color="#FFF" />
            </View>
            <View>
              <Text style={rewardStyles.balLabel}>Total Cashback</Text>
              <Text style={rewardStyles.balValue}>₦{cashback.toLocaleString()}</Text>
              <TouchableOpacity style={rewardStyles.withdrawBtn} onPress={handleWithdrawCashback}>
                <Text style={rewardStyles.balAction}>Withdraw to Wallet</Text>
                <Ionicons name="arrow-forward" size={14} color="#FFF" />
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>

        {/* Daily Check-in */}
        <TouchableOpacity
          style={[
            rewardStyles.checkinCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
            hasCheckedIn && { opacity: 0.7 },
          ]}
          onPress={handleDailyCheckin}
          disabled={isCheckingIn}
        >
          <View style={[rewardStyles.checkinIconBox, { backgroundColor: hasCheckedIn ? '#10B98115' : 'rgba(14, 165, 233, 0.1)' }]}>
            <Ionicons name={hasCheckedIn ? 'checkmark-circle' : 'calendar'} size={28} color={hasCheckedIn ? '#10B981' : '#0EA5E9'} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[rewardStyles.checkinTitle, { color: colors.textPrimary }]}>Daily Check-in</Text>
            <Text style={[rewardStyles.checkinSub, { color: colors.textSecondary }]}>
              {hasCheckedIn ? 'Successfully claimed today!' : 'Get free cashback daily by checking in'}
            </Text>
          </View>
          {isCheckingIn ? (
            <ActivityIndicator color={primary} />
          ) : (
            <View style={[rewardStyles.checkinBtn, { backgroundColor: hasCheckedIn ? '#10B981' : primary }]}>
              <Text style={rewardStyles.checkinBtnText}>{hasCheckedIn ? 'Claimed' : 'Claim'}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Personal Cashback Section */}
        <View style={{ marginBottom: 24 }}>
          <View style={rewardStyles.sectionHeader}>
            <View style={[rewardStyles.secIcon, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="gift" size={20} color="#F59E0B" />
            </View>
            <Text style={[rewardStyles.secTitle, { color: colors.textPrimary }]}>PERSONAL CASHBACK</Text>
          </View>

          <View style={rewardStyles.cashbackGrid}>
            {[
              { label: 'AIRTIME', val: '500', icon: 'phone-portrait-outline', bg: '#F0FDF4', color: '#22C55E' },
              { label: '1GB DATA', val: '50', icon: 'wifi-outline', bg: '#EFF6FF', color: '#3B82F6' },
              { label: 'ELECTRICITY', val: '500', icon: 'flash-outline', bg: '#FFFBEB', color: '#F59E0B' },
              { label: 'CABLE TV', val: '100', icon: 'tv-outline', bg: '#F5F3FF', color: '#8B5CF6' },
            ].map((item, index) => (
              <View key={index} style={[rewardStyles.cashbackCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={[rewardStyles.cashbackIconBox, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon as any} size={22} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={rewardStyles.cashbackCardLabel}>{item.label}</Text>
                  <Text style={[rewardStyles.cashbackCardVal, { color: colors.textPrimary }]}>
                    Up to <Text style={{ color: item.color, fontWeight: '800' }}>₦{item.val}</Text>
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Referral Campaign Card (hidden automatically when enabled === false) */}
        <ReferralCampaignCard refreshKey={campaignRefreshKey} />

        {/* Refer & Earn Section */}
        <View style={[rewardStyles.rewardSection, { backgroundColor: colors.surface, padding: 24 }]}>
          <View style={rewardStyles.sectionHeader}>
            <View style={[rewardStyles.secIcon, { backgroundColor: '#EEF2FF', width: 44, height: 44 }]}>
              <Ionicons name="people-outline" size={24} color="#6366F1" />
            </View>
            <Text style={[rewardStyles.secTitle, { color: colors.textPrimary, fontSize: 20 }]}>Refer & Earn</Text>
          </View>

          <Text style={rewardStyles.secDesc}>
            Invite friends to join <Text style={{ color: colors.textPrimary, fontWeight: '700', fontFamily: fonts.bold }}>{Config.APP_NAME}</Text> and build your passive income stream:
          </Text>

          <View style={rewardStyles.referBulletPoints}>
            {[
              { text: 'Earn ', val: '₦500', sub: ' when they upgrade to ', bold: 'TOP USER' },
              { text: 'Earn ', val: '₦1,000', sub: ' when they upgrade to ', bold: 'AFFILIATE USER' },
              { text: 'Earn ', val: '0.5%', sub: ' commission on every purchase they make for life!' },
            ].map((item, i) => (
              <View key={i} style={rewardStyles.bulletRow}>
                <View style={[rewardStyles.bullet, { backgroundColor: '#6366F1' }]} />
                <Text style={rewardStyles.bulletText}>
                  {item.text}
                  <Text style={{ color: '#6366F1', fontWeight: '800', fontFamily: fonts.bold }}>{item.val}</Text>
                  {item.sub}
                  <Text style={{ color: colors.textPrimary, fontWeight: '700', fontFamily: fonts.bold }}>{item.bold || ''}</Text>
                </Text>
              </View>
            ))}
          </View>

          {/* Effective Referral Code Box */}
          <View style={[rewardStyles.refCodeBox, { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <View style={rewardStyles.refLabelRow}>
                <Text style={rewardStyles.refLabel}>YOUR REFERRAL CODE</Text>
                {isCustomCode && (
                  <View style={[rewardStyles.customBadge, { backgroundColor: primary + '1A' }]}>
                    <Text style={[rewardStyles.customBadgeText, { color: primary }]}>CUSTOM</Text>
                  </View>
                )}
              </View>
              <Text style={[rewardStyles.refCode, { color: colors.textPrimary }]}>
                {displayCode || '---'}
              </Text>
            </View>
            <TouchableOpacity
              style={[rewardStyles.copyIconBtn, { backgroundColor: isDarkMode ? colors.surface : '#FFF' }]}
              onPress={() => copyToClipboard(displayCode, 'Referral code copied!')}
            >
              <Ionicons name="copy-outline" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Shareable Referral Link */}
          {Boolean(shareLink) && (
            <TouchableOpacity
              style={[
                rewardStyles.refLinkBox,
                { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
              ]}
              activeOpacity={0.75}
              onPress={() => copyToClipboard(shareLink, 'Referral link copied!')}
            >
              <Ionicons name="link-outline" size={16} color={primary} />
              <Text style={[rewardStyles.refLinkText, { color: colors.textSecondary }]} numberOfLines={1}>
                {shareLink}
              </Text>
              <Ionicons name="copy-outline" size={16} color="#64748B" />
            </TouchableOpacity>
          )}

          {/* Referral Stats */}
          <View style={rewardStyles.statsRow}>
            <View style={[rewardStyles.statBox, { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border }]}>
              <Text style={[rewardStyles.statValue, { color: colors.textPrimary }]}>{totalReferrals}</Text>
              <Text style={rewardStyles.statName}>People Referred</Text>
            </View>
            <View style={[rewardStyles.statBox, { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border }]}>
              <Text style={[rewardStyles.statValue, { color: colors.textPrimary }]}>
                ₦{totalRewardAmount.toLocaleString()}
              </Text>
              <Text style={rewardStyles.statName}>Referral Rewards</Text>
            </View>
          </View>

          <TouchableOpacity style={[rewardStyles.shareBtn, { backgroundColor: primary }]} onPress={handleShare}>
            <Ionicons name="share-social-outline" size={20} color="#FFF" style={{ marginRight: 10 }} />
            <Text style={rewardStyles.shareBtnText}>Share Referral Link</Text>
          </TouchableOpacity>
        </View>

        {/* Referred Users & Rewards List */}
        <View style={[rewardStyles.rewardSection, { backgroundColor: colors.surface, padding: 20 }]}>
          <View
            style={[
              rewardStyles.listTabRow,
              { backgroundColor: isDarkMode ? colors.inputBg : '#F1F5F9' },
            ]}
          >
            <TouchableOpacity
              style={[
                rewardStyles.listTabBtn,
                activeRefTab === 'referrals' && { backgroundColor: primary },
              ]}
              onPress={() => setActiveRefTab('referrals')}
            >
              <Text
                style={[
                  rewardStyles.listTabText,
                  { color: activeRefTab === 'referrals' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Referred Users ({referredUsers.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                rewardStyles.listTabBtn,
                activeRefTab === 'rewards' && { backgroundColor: primary },
              ]}
              onPress={() => setActiveRefTab('rewards')}
            >
              <Text
                style={[
                  rewardStyles.listTabText,
                  { color: activeRefTab === 'rewards' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Rewards ({referralRewards.length})
              </Text>
            </TouchableOpacity>
          </View>

          {isLoadingReferral ? (
            <View style={rewardStyles.emptyBox}>
              <ActivityIndicator color={primary} />
            </View>
          ) : activeRefTab === 'referrals' ? (
            referredUsers.length === 0 ? (
              <View style={rewardStyles.emptyBox}>
                <Ionicons name="people-outline" size={32} color={colors.textSecondary} />
                <Text style={[rewardStyles.emptyText, { color: colors.textSecondary }]}>
                  No referred users yet. Share your code to start earning!
                </Text>
              </View>
            ) : (
              <FlatList
                data={referredUsers}
                scrollEnabled={false}
                keyExtractor={(item, idx) => `${item.id ?? idx}`}
                renderItem={({ item, index }) => {
                  const displayName = item.name?.trim() || 'User';
                  const initial = displayName.charAt(0).toUpperCase();
                  const txnCount = Number(item.transaction_count ?? 0);
                  const isLast = index === referredUsers.length - 1;
                  return (
                    <View
                      style={[
                        rewardStyles.itemRow,
                        { borderBottomColor: isLast ? 'transparent' : colors.border },
                      ]}
                    >
                      <View style={[rewardStyles.avatarCircle, { backgroundColor: primary + '1A' }]}>
                        <Text style={[rewardStyles.avatarText, { color: primary }]}>{initial}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[rewardStyles.itemTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                          {displayName}
                        </Text>
                        {Boolean(item.email) && (
                          <Text style={[rewardStyles.itemSub, { color: colors.textSecondary }]} numberOfLines={1}>
                            {item.email}
                          </Text>
                        )}
                        <Text style={[rewardStyles.itemMeta, { color: colors.textSecondary }]}>
                          Joined {formatDate(item.created_at)}
                        </Text>
                      </View>
                      <View style={[rewardStyles.txnBadge, { backgroundColor: primary + '15' }]}>
                        <Text style={[rewardStyles.txnBadgeText, { color: primary }]}>
                          {txnCount} {txnCount === 1 ? 'txn' : 'txns'}
                        </Text>
                      </View>
                    </View>
                  );
                }}
              />
            )
          ) : referralRewards.length === 0 ? (
            <View style={rewardStyles.emptyBox}>
              <Ionicons name="gift-outline" size={32} color={colors.textSecondary} />
              <Text style={[rewardStyles.emptyText, { color: colors.textSecondary }]}>
                No referral rewards earned yet.
              </Text>
            </View>
          ) : (
            <FlatList
              data={referralRewards}
              scrollEnabled={false}
              keyExtractor={(item, idx) => item.transaction_ref || `${item.referred_id ?? idx}-${idx}`}
              renderItem={({ item, index }) => {
                const amountNum = Number(item.amount ?? 0);
                const isLast = index === referralRewards.length - 1;
                return (
                  <View
                    style={[
                      rewardStyles.itemRow,
                      { borderBottomColor: isLast ? 'transparent' : colors.border },
                    ]}
                  >
                    <View style={[rewardStyles.avatarCircle, { backgroundColor: '#10B9811A' }]}>
                      <Ionicons name="cash-outline" size={18} color="#10B981" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[rewardStyles.itemTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                        {item.referred_name || item.referred_email || 'Referral Bonus'}
                      </Text>
                      <Text style={[rewardStyles.itemSub, { color: colors.textSecondary }]} numberOfLines={1}>
                        {formatTriggerLabel(item.trigger_type)}
                      </Text>
                      <Text style={[rewardStyles.itemMeta, { color: colors.textSecondary }]}>
                        {formatDate(item.created_at)}
                      </Text>
                    </View>
                    <Text style={rewardStyles.rewardAmt}>
                      +₦{amountNum.toLocaleString()}
                    </Text>
                  </View>
                );
              }}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
