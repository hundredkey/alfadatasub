import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import apiClient from '../../api/client';
import { useAlertStore } from '../../store/useAlertStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';

type Level = {
  id: number;
  name: string;
  title: string;
  price: string;
};

const LEVEL_META: Record<string, { icon: string; color: string; description: string }> = {
  'TOP USER': {
    icon: 'star',
    color: '#F59E0B',
    description: 'Unlock better data rates and priority support.',
  },
  'AFFILIATE USER': {
    icon: 'people',
    color: '#10B981',
    description: 'Earn commissions by referring new users to the platform.',
  },
  'API USER': {
    icon: 'code-slash',
    color: '#6366F1',
    description: 'Integrate your own system with our full API access.',
  },
};

export default function UpgradeAccountScreen() {
  const router = useRouter();
  const { getColors, primary, secondary, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const { user, setUser } = useAuthStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [levels, setLevels] = useState<Level[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [currentLevel, setCurrentLevel] = useState<string>('');

  useEffect(() => {
    fetchLevels();
  }, []);

  const fetchLevels = async () => {
    try {
      const res = await apiClient.get('/get-levels');
      setLevels(res.data?.levels || []);
      setCurrentLevel(user?.type || '');
    } catch (err) {
      console.error('Failed to fetch levels:', err);
      showAlert({ title: 'Error', message: 'Failed to load account levels. Please try again.', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };



  const handleUpgrade = (level: Level) => {
    // Basic hierarchy logic for frontend validation
    const hierarchy: Record<string, number> = { 'TOP': 1, 'AFFI': 2, 'AFFILIATE': 2, 'API': 3, 'SMART': 0 };
    const userType = (user?.type || 'USER').split(' ')[0].toUpperCase();
    const targetType = level.name.split(' ')[0].toUpperCase();

    const userRank = hierarchy[userType] || 0;
    const targetRank = hierarchy[targetType] || 0;

    if (userRank >= targetRank && userRank !== 0) {
      showAlert({
        title: 'Invalid Action',
        message: 'You are already on this level or a higher one. You cannot downgrade your account.',
        type: 'warning'
      });
      return;
    }

    showAlert({
      title: `Upgrade to ${level.name}`,
      message: `₦${Number(level.price).toLocaleString()} will be deducted from your wallet balance. Do you want to proceed?`,
      type: 'info',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Upgrade Now',
          style: 'default',
          onPress: () => performUpgrade(level.id, level.name),
        },
      ],
    });
  };

  const performUpgrade = async (levelId: number, levelName: string) => {
    setUpgrading(levelId.toString());
    try {
      const res = await apiClient.post('/upgrade-level', { level: levelId });

      if (res.data?.user) {
        setUser(res.data.user);
        setCurrentLevel(res.data.user.type || '');
      }

      const msg = res.data?.message || 'Account upgraded successfully!';
      showAlert({
        title: 'Success! 🎉',
        message: msg,
        type: 'success',
        buttons: [{ text: 'Great!', style: 'default', onPress: () => router.back() }],
      });
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to upgrade. Please check your wallet balance.';
      showAlert({ title: 'Upgrade Failed', message: msg, type: 'error' });
    } finally {
      setUpgrading(null);
    }
  };

  const meta = (name: string) =>
    LEVEL_META[name] ?? { icon: 'ribbon', color: primary, description: 'Upgrade your account for more features.' };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Hero Header */}
      <LinearGradient colors={[primary, secondary]} style={styles.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={styles.heroIcon}>
          <Ionicons name="trending-up" size={40} color="#FFF" />
        </View>
        <Text style={styles.heroTitle}>Upgrade Your Account</Text>
        <Text style={styles.heroSubtitle}>Choose a plan to unlock more features and benefits</Text>

        {currentLevel ? (
          <View style={styles.currentBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#FFF" />
            <Text style={styles.currentBadgeText}>Current: {currentLevel}</Text>
          </View>
        ) : null}
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <ActivityIndicator color={primary} size="large" style={{ marginTop: 60 }} />
        ) : (
          <>
            {levels.map((level) => {
              const m = meta(level.name);
              const isCurrentLevel = currentLevel && (
                level.name.toLowerCase() === currentLevel.toLowerCase() ||
                level.name.toLowerCase().includes(currentLevel.toLowerCase()) ||
                currentLevel.toLowerCase().includes(level.name.toLowerCase().split(' ')[0])
              );
              const isUpgradingThis = upgrading === level.id.toString();

              return (
                <View
                  key={level.id}
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: isCurrentLevel ? m.color : colors.border },
                    isCurrentLevel && { borderWidth: 2 },
                  ]}
                >
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View style={[styles.levelIcon, { backgroundColor: m.color + '15' }]}>
                      <Ionicons name={m.icon as any} size={28} color={m.color} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 16 }}>
                      <Text style={[styles.levelName, { color: colors.textPrimary }]}>{level.name}</Text>
                      <Text style={[styles.levelDesc, { color: colors.textSecondary }]}>{m.description}</Text>
                    </View>
                    {isCurrentLevel && (
                      <View style={[styles.activeBadge, { backgroundColor: m.color + '20' }]}>
                        <Text style={[styles.activeBadgeText, { color: m.color }]}>Active</Text>
                      </View>
                    )}
                  </View>

                  {/* Divider */}
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />

                  {/* Price + Button Row */}
                  <View style={styles.cardFooter}>
                    <View>
                      <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>One-time fee</Text>
                      <Text style={[styles.price, { color: m.color }]}>
                        ₦{Number(level.price).toLocaleString()}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.upgradeBtn,
                        { backgroundColor: isCurrentLevel ? colors.border : m.color },
                      ]}
                      onPress={() => handleUpgrade(level)}
                      disabled={isCurrentLevel || isUpgradingThis}
                    >
                      {isUpgradingThis ? (
                        <ActivityIndicator color="#FFF" size="small" />
                      ) : (
                        <>
                          <Text style={styles.upgradeBtnText}>
                            {isCurrentLevel ? 'Current Plan' : 'Upgrade'}
                          </Text>
                          {!isCurrentLevel && (
                            <Ionicons name="arrow-forward" size={16} color="#FFF" style={{ marginLeft: 6 }} />
                          )}
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}

            <View style={[styles.noteCard, { backgroundColor: colors.surface }]}>
              <Ionicons name="information-circle-outline" size={20} color={primary} />
              <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                Upgrade fees are deducted from your wallet balance. Ensure you have sufficient funds before proceeding.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    paddingTop: 40,
    paddingBottom: 40,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  heroIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '500',
    lineHeight: 20,
  },
  currentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 16,
    gap: 6,
  },
  currentBadgeText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  content: { padding: 20, paddingBottom: 40 },
  card: {
    borderRadius: 24,
    marginBottom: 16,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', padding: 20 },
  levelIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelName: { fontSize: 17, fontWeight: '800', marginBottom: 4 },
  levelDesc: { fontSize: 13, lineHeight: 18, fontWeight: '500', flexShrink: 1 },
  activeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginLeft: 8,
  },
  activeBadgeText: { fontSize: 11, fontWeight: '800' },
  divider: { height: 1, marginHorizontal: 20 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
  },
  priceLabel: { fontSize: 12, fontWeight: '600', marginBottom: 2 },
  price: { fontSize: 22, fontWeight: '900' },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    minWidth: 110,
    justifyContent: 'center',
  },
  upgradeBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    marginTop: 8,
  },
  noteText: { flex: 1, fontSize: 13, lineHeight: 20, fontWeight: '500' },
});
