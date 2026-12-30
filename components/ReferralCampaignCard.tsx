import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../api/client';
import { useAlertStore } from '../store/useAlertStore';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { runWithoutAppLock } from '../utils/appLockGuard';

export interface CampaignStage1 {
  enabled: boolean;
  inviter_amount: number;
  friend_amount: number;
  min_deposit: number;
  min_data_spend: number;
}

export interface CampaignStageN {
  enabled: boolean;
  inviter_amount: number;
  min_orders: number;
}

export interface CampaignFriend {
  id: number | string;
  name?: string | null;
  joined_at?: string | null;
  qualifying_orders?: number;
  stage2_target?: number;
  stage3_target?: number;
  stage1_done?: boolean;
  stage2_done?: boolean;
  stage3_done?: boolean;
  earned?: number;
  held?: number;
  waiting?: number;
  max_reward?: number;
  progress_percent?: number;
}

export interface ReferralCampaignResponse {
  enabled: boolean;
  campaign_bonus?: number;
  total_earned?: number;
  total_held?: number;
  max_per_friend?: number;
  effective_referral_code?: string | null;
  is_custom_code?: boolean;
  referral_link?: string | null;
  whatsapp_share_url?: string | null;
  bonus_note?: string | null;
  stages?: {
    stage1?: CampaignStage1;
    stage2?: CampaignStageN;
    stage3?: CampaignStageN;
  };
  rules?: {
    min_order_amount?: number;
    max_orders_per_day?: number;
  };
  extras?: {
    per_purchase_enabled?: boolean;
    per_purchase_amount?: number;
    milestone_enabled?: boolean;
    milestone_target?: number;
    milestone_amount?: number;
    active_friends?: number;
  };
  friends?: CampaignFriend[];
}

interface ReferralCampaignCardProps {
  refreshKey?: number;
}

function formatMoney(value?: number | string | null, decimals = 0): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const normalized = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function ReferralCampaignCard({ refreshKey = 0 }: ReferralCampaignCardProps) {
  const { user } = useAuthStore();
  const { primary, secondary, isDarkMode, getColors, fonts: storeFonts } =
    useThemeStore() as any;
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };

  const [campaign, setCampaign] = useState<ReferralCampaignResponse | null>(null);

  const fetchCampaign = useCallback(async () => {
    try {
      const res = await apiClient.get('/referral-campaign');
      const payload =
        res.data?.data && typeof res.data.data === 'object'
          ? res.data.data
          : res.data;
      setCampaign(payload || null);
    } catch {
      setCampaign(null);
    }
  }, []);

  useEffect(() => {
    fetchCampaign();
  }, [fetchCampaign, refreshKey]);

  // Rule: When enabled !== true, hide the Referral Campaign card completely
  if (!campaign || campaign.enabled !== true) {
    return null;
  }

  const campaignBonus = Number(campaign.campaign_bonus ?? 0);
  const totalHeld = Number(campaign.total_held ?? 0);
  const maxPerFriend = Number(campaign.max_per_friend ?? 0);
  const effectiveCode =
    campaign.effective_referral_code ||
    user?.referral_code ||
    (user?.id != null ? String(user.id) : '');
  const isCustomCode = Boolean(campaign.is_custom_code);
  const referralLink = campaign.referral_link || '';
  const whatsappShareUrl = campaign.whatsapp_share_url || '';
  const bonusNote =
    campaign.bonus_note ||
    'Campaign bonus can be used for Data and Airtime purchases only (no bank withdrawal).';

  const stage1 = campaign.stages?.stage1;
  const stage2 = campaign.stages?.stage2;
  const stage3 = campaign.stages?.stage3;
  const hasActiveStages = Boolean(
    stage1?.enabled || stage2?.enabled || stage3?.enabled,
  );

  const extras = campaign.extras;
  const milestoneEnabled = Boolean(extras?.milestone_enabled);
  const milestoneTarget = Math.max(1, Number(extras?.milestone_target ?? 1));
  const activeFriends = Number(extras?.active_friends ?? 0);
  const milestonePercent = Math.min(100, Math.max(0, (activeFriends / milestoneTarget) * 100));

  const friends = Array.isArray(campaign.friends) ? campaign.friends : [];

  const handleCopy = async (text: string, msg: string) => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    showAlert({ title: 'Copied!', message: msg, type: 'success' });
  };

  const handleWhatsAppShare = async () => {
    if (whatsappShareUrl) {
      try {
        await runWithoutAppLock(() => Linking.openURL(whatsappShareUrl));
        return;
      } catch {
        // Fall through to native share sheet if WhatsApp cannot open
      }
    }
    const fallbackMessage = `Join using my referral code ${effectiveCode}${referralLink ? `\n${referralLink}` : ''}`;
    try {
      await runWithoutAppLock(() => Share.share({ message: fallbackMessage }));
    } catch {
      // Ignore share cancellation
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Campaign Bonus Balance Banner */}
      <LinearGradient
        colors={[primary || '#4A72FF', secondary || '#1E293B']}
        style={styles.banner}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.bannerTopRow}>
          <View style={styles.campaignTag}>
            <Ionicons name="sparkles" size={13} color="#FFF" />
            <Text style={[styles.campaignTagText, { fontFamily: fonts.bold }]}>
              REFER & EARN CAMPAIGN
            </Text>
          </View>
          {maxPerFriend > 0 && (
            <View style={styles.maxPill}>
              <Text style={[styles.maxPillText, { fontFamily: fonts.bold }]}>
                Up to ₦{formatMoney(maxPerFriend)}/friend
              </Text>
            </View>
          )}
        </View>

        <Text style={[styles.balanceLabel, { fontFamily: fonts.medium }]}>
          Campaign Bonus Balance
        </Text>
        <Text style={[styles.balanceValue, { fontFamily: fonts.extraBold }]}>
          ₦{formatMoney(campaignBonus, 2)}
        </Text>

        {totalHeld > 0 && (
          <View style={styles.heldBadge}>
            <Ionicons name="time-outline" size={14} color="#FEF3C7" />
            <Text style={[styles.heldBadgeText, { fontFamily: fonts.bold }]}>
              ₦{formatMoney(totalHeld)} pending approval
            </Text>
          </View>
        )}

        <View style={styles.noteBox}>
          <Ionicons name="information-circle-outline" size={15} color="rgba(255,255,255,0.9)" />
          <Text style={[styles.noteText, { fontFamily: fonts.regular }]}>
            {bonusNote}
          </Text>
        </View>
      </LinearGradient>

      {/* Active Stages */}
      {hasActiveStages && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontFamily: fonts.bold }]}>
            How You Earn Per Friend
          </Text>
          <View style={styles.stagesList}>
            {stage1?.enabled && (
              <View
                style={[
                  styles.stageRow,
                  { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
                ]}
              >
                <View style={[styles.stagePill, { backgroundColor: primary + '1A' }]}>
                  <Text style={[styles.stagePillText, { color: primary, fontFamily: fonts.bold }]}>S1</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stageTitle, { color: colors.textPrimary, fontFamily: fonts.semiBold }]}>
                    Earn ₦{formatMoney(stage1.inviter_amount)}
                    {stage1.friend_amount > 0 ? ` (+₦${formatMoney(stage1.friend_amount)} for friend)` : ''}
                  </Text>
                  <Text style={[styles.stageSub, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
                    Friend deposits ₦{formatMoney(stage1.min_deposit)}+ & spends ₦{formatMoney(stage1.min_data_spend)}+ on data
                  </Text>
                </View>
              </View>
            )}

            {stage2?.enabled && (
              <View
                style={[
                  styles.stageRow,
                  { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
                ]}
              >
                <View style={[styles.stagePill, { backgroundColor: primary + '1A' }]}>
                  <Text style={[styles.stagePillText, { color: primary, fontFamily: fonts.bold }]}>S2</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stageTitle, { color: colors.textPrimary, fontFamily: fonts.semiBold }]}>
                    Earn ₦{formatMoney(stage2.inviter_amount)}
                  </Text>
                  <Text style={[styles.stageSub, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
                    When friend completes {stage2.min_orders} qualifying data orders
                  </Text>
                </View>
              </View>
            )}

            {stage3?.enabled && (
              <View
                style={[
                  styles.stageRow,
                  { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
                ]}
              >
                <View style={[styles.stagePill, { backgroundColor: primary + '1A' }]}>
                  <Text style={[styles.stagePillText, { color: primary, fontFamily: fonts.bold }]}>S3</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stageTitle, { color: colors.textPrimary, fontFamily: fonts.semiBold }]}>
                    Earn ₦{formatMoney(stage3.inviter_amount)}
                  </Text>
                  <Text style={[styles.stageSub, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
                    When friend completes {stage3.min_orders} qualifying data orders
                  </Text>
                </View>
              </View>
            )}
          </View>

          {campaign.rules && (
            <Text style={[styles.rulesText, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
              Qualifying order: min ₦{formatMoney(campaign.rules.min_order_amount)} • max{' '}
              {campaign.rules.max_orders_per_day}/day
            </Text>
          )}

          {extras?.per_purchase_enabled === true && (
            <View style={[styles.extraNoteBox, { backgroundColor: '#10B98115', borderColor: '#10B98140' }]}>
              <Ionicons name="add-circle-outline" size={16} color="#10B981" />
              <Text style={[styles.extraNoteText, { color: '#10B981', fontFamily: fonts.semiBold }]}>
                Plus ₦{formatMoney(extras.per_purchase_amount)} per qualifying data purchase
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Optional Milestone Bonus Card */}
      {milestoneEnabled && (
        <View
          style={[
            styles.milestoneCard,
            { backgroundColor: isDarkMode ? colors.inputBg : '#FEFCE8', borderColor: '#FDE047' },
          ]}
        >
          <View style={styles.milestoneHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="trophy" size={18} color="#CA8A04" />
              <Text style={[styles.milestoneTitle, { color: colors.textPrimary, fontFamily: fonts.bold }]}>
                Milestone Bonus: ₦{formatMoney(extras?.milestone_amount)}
              </Text>
            </View>
            <Text style={[styles.milestoneCount, { color: '#CA8A04', fontFamily: fonts.bold }]}>
              {activeFriends} / {milestoneTarget}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: isDarkMode ? '#334155' : '#FEF08A' }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${milestonePercent}%`, backgroundColor: '#EAB308' },
              ]}
            />
          </View>
          <Text style={[styles.milestoneSub, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
            Reach {milestoneTarget} active friends to unlock ₦{formatMoney(extras?.milestone_amount)}
          </Text>
        </View>
      )}

      {/* Referral Code, Link & WhatsApp Share Button */}
      <View style={styles.section}>
        <View
          style={[
            styles.codeBox,
            { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
          ]}
        >
          <View style={{ flex: 1 }}>
            <View style={styles.codeLabelRow}>
              <Text style={[styles.codeLabel, { fontFamily: fonts.bold }]}>CAMPAIGN REFERRAL CODE</Text>
              {isCustomCode && (
                <View style={[styles.customBadge, { backgroundColor: primary + '1A' }]}>
                  <Text style={[styles.customBadgeText, { color: primary, fontFamily: fonts.bold }]}>
                    CUSTOM
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.codeValue, { color: colors.textPrimary, fontFamily: fonts.extraBold }]}>
              {effectiveCode || '---'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.copyBtn, { backgroundColor: isDarkMode ? colors.surface : '#FFF' }]}
            onPress={() => handleCopy(effectiveCode, 'Referral code copied!')}
          >
            <Ionicons name="copy-outline" size={20} color="#64748B" />
          </TouchableOpacity>
        </View>

        {Boolean(referralLink) && (
          <TouchableOpacity
            style={[
              styles.linkRow,
              { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
            ]}
            activeOpacity={0.75}
            onPress={() => handleCopy(referralLink, 'Referral link copied!')}
          >
            <Ionicons name="link-outline" size={16} color={primary} />
            <Text style={[styles.linkText, { color: colors.textSecondary, fontFamily: fonts.medium }]} numberOfLines={1}>
              {referralLink}
            </Text>
            <Ionicons name="copy-outline" size={16} color="#64748B" />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.whatsappBtn}
          activeOpacity={0.85}
          onPress={handleWhatsAppShare}
        >
          <Ionicons name="logo-whatsapp" size={22} color="#FFF" />
          <Text style={[styles.whatsappBtnText, { fontFamily: fonts.bold }]}>
            Share on WhatsApp
          </Text>
        </TouchableOpacity>
      </View>

      {/* Friends Progress List */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontFamily: fonts.bold }]}>
          Friends Progress ({friends.length})
        </Text>

        {friends.length === 0 ? (
          <View
            style={[
              styles.emptyFriends,
              { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
            ]}
          >
            <Ionicons name="people-outline" size={28} color={colors.textSecondary} />
            <Text style={[styles.emptyFriendsText, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
              No campaign referrals yet. Share on WhatsApp to invite your friends!
            </Text>
          </View>
        ) : (
          <View style={styles.friendsList}>
            {friends.map((friend, idx) => {
              const progress = Math.min(100, Math.max(0, Number(friend.progress_percent ?? 0)));
              const qualifying = Number(friend.qualifying_orders ?? 0);
              const stage3Target = Number(friend.stage3_target ?? stage3?.min_orders ?? 40);
              const earned = Number(friend.earned ?? 0);
              const waiting = Number(friend.waiting ?? 0);
              const isCompleted = waiting <= 0;

              return (
                <View
                  key={`${friend.id ?? idx}`}
                  style={[
                    styles.friendCard,
                    { backgroundColor: isDarkMode ? colors.inputBg : '#F8FAFC', borderColor: colors.border },
                  ]}
                >
                  <View style={styles.friendTopRow}>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.friendName, { color: colors.textPrimary, fontFamily: fonts.semiBold }]}
                        numberOfLines={1}
                      >
                        {friend.name?.trim() || 'Friend'}
                      </Text>
                      {Boolean(friend.joined_at) && (
                        <Text style={[styles.friendJoined, { color: colors.textSecondary, fontFamily: fonts.regular }]}>
                          Joined {formatDate(friend.joined_at)}
                        </Text>
                      )}
                    </View>

                    {/* Stage Checkmarks S1, S2, S3 */}
                    <View style={styles.stageChipsRow}>
                      {[
                        { label: 'S1', done: Boolean(friend.stage1_done) },
                        { label: 'S2', done: Boolean(friend.stage2_done) },
                        { label: 'S3', done: Boolean(friend.stage3_done) },
                      ].map((st) => (
                        <View
                          key={st.label}
                          style={[
                            styles.stageChip,
                            {
                              backgroundColor: st.done
                                ? '#10B981'
                                : isDarkMode
                                  ? '#1E293B'
                                  : '#E2E8F0',
                            },
                          ]}
                        >
                          {st.done && <Ionicons name="checkmark" size={11} color="#FFF" />}
                          <Text
                            style={[
                              styles.stageChipText,
                              {
                                color: st.done ? '#FFF' : colors.textSecondary,
                                fontFamily: fonts.bold,
                              },
                            ]}
                          >
                            {st.label}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* Progress Bar */}
                  <View
                    style={[
                      styles.progressTrack,
                      { backgroundColor: isDarkMode ? '#1E293B' : '#E2E8F0', marginVertical: 10 },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${progress}%`,
                          backgroundColor: isCompleted ? '#10B981' : primary || '#4A72FF',
                        },
                      ]}
                    />
                  </View>

                  <Text style={[styles.friendOrders, { color: colors.textSecondary, fontFamily: fonts.medium }]}>
                    {qualifying} / {stage3Target} qualifying data orders
                  </Text>
                  <Text
                    style={[
                      styles.friendStatus,
                      {
                        color: isCompleted ? '#10B981' : colors.textPrimary,
                        fontFamily: fonts.semiBold,
                      },
                    ]}
                  >
                    {isCompleted
                      ? `Earned: ₦${formatMoney(earned)} • Completed!`
                      : `Earned: ₦${formatMoney(earned)} • ₦${formatMoney(waiting)} still waiting`}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 24,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
  },
  banner: {
    padding: 22,
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  campaignTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  campaignTagText: {
    color: '#FFF',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  maxPill: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  maxPillText: {
    color: '#FFF',
    fontSize: 11,
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    marginBottom: 4,
  },
  balanceValue: {
    color: '#FFF',
    fontSize: 32,
    marginBottom: 10,
  },
  heldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(254, 243, 199, 0.5)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginBottom: 12,
  },
  heldBadgeText: {
    color: '#FEF3C7',
    fontSize: 12,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.16)',
    padding: 10,
    borderRadius: 12,
  },
  noteText: {
    flex: 1,
    color: 'rgba(255,255,255,0.92)',
    fontSize: 12,
    lineHeight: 17,
  },
  section: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 6,
  },
  sectionTitle: {
    fontSize: 15,
    marginBottom: 12,
  },
  stagesList: {
    gap: 10,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  stagePill: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stagePillText: {
    fontSize: 12,
  },
  stageTitle: {
    fontSize: 13,
  },
  stageSub: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 16,
  },
  rulesText: {
    fontSize: 11,
    marginTop: 10,
  },
  extraNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
  },
  extraNoteText: {
    flex: 1,
    fontSize: 12,
  },
  milestoneCard: {
    marginHorizontal: 20,
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  milestoneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  milestoneTitle: {
    fontSize: 13,
  },
  milestoneCount: {
    fontSize: 13,
  },
  milestoneSub: {
    fontSize: 11,
    marginTop: 8,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  codeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  codeLabel: {
    fontSize: 10,
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  customBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  customBadgeText: {
    fontSize: 9,
  },
  codeValue: {
    fontSize: 19,
    letterSpacing: 1,
  },
  copyBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  linkText: {
    flex: 1,
    fontSize: 12,
  },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#25D366',
    height: 52,
    borderRadius: 16,
  },
  whatsappBtnText: {
    color: '#FFF',
    fontSize: 15,
  },
  emptyFriends: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
    marginBottom: 16,
  },
  emptyFriendsText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  friendsList: {
    gap: 10,
    marginBottom: 16,
  },
  friendCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  friendTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  friendName: {
    fontSize: 14,
  },
  friendJoined: {
    fontSize: 11,
    marginTop: 2,
  },
  stageChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stageChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stageChipText: {
    fontSize: 10,
  },
  friendOrders: {
    fontSize: 12,
    marginBottom: 4,
  },
  friendStatus: {
    fontSize: 12,
  },
});
