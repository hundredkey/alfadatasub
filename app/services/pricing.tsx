import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Dimensions, FlatList, RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import apiClient from '../../api/client';
import { useThemeStore } from '../../store/useThemeStore';

type PricingItem = {
  id: string | number;
  service: string;
  network?: string;
  type?: string;
  plan?: string;
  price: number;
  discount?: number | string;
  status?: string;
  subGroup?: string;
};

type PricingGroup = {
  category: string;
  items: PricingItem[];
  color: string;
  icon: string;
};

export default function PricingScreen() {
  const { primary, getColors } = useThemeStore();
  const colors = getColors();

  const [groups, setGroups] = useState<PricingGroup[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadPricing();
  }, []);

  const loadPricing = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setIsFetching(true);
    try {
      const res = await apiClient.get('/pricing');
      const built = buildGroups(res.data);
      setGroups(built);
      if (built.length > 0 && !selectedCategory) setSelectedCategory(built[0].category);
    } catch (err) {
      console.error('Pricing Load Error:', err);
      setGroups([]);
    } finally {
      setIsFetching(false);
      setRefreshing(false);
    }
  };

  const buildGroups = (resp: any): PricingGroup[] => {
    if (!resp) return [];

    const result: PricingGroup[] = [];

    // Helper to add items to groups
    const addToGroup = (category: string, icon: string, color: string, rawItems: any[], mapper: (item: any) => PricingItem) => {
      if (!rawItems || rawItems.length === 0) return;
      
      const items = rawItems.map(mapper).filter(item => 
        item.status === 'On' || item.status === 'Active'
      );
      
      if (items.length === 0) return;

      // Sort items by subGroup then by Price
      items.sort((a, b) => {
        const sg = String(a.subGroup || '').localeCompare(String(b.subGroup || ''));
        if (sg !== 0) return sg;
        return a.price - b.price;
      });

      result.push({
        category,
        icon,
        color,
        items
      });
    };

    // 1. Data Plans
    addToGroup('Data Bundles', 'wifi', '#3B82F6', resp.dataPlans, (item) => {
      const margin = parseFloat(item.smartdiscount || 0);
      const finalPrice = parseFloat(item.buydiscount || item.amount || 0) + margin;
      const net = String(item.network || '').toUpperCase();
      const type = String(item.type || '').toUpperCase();

      return {
        id: `data-${item.id}`,
        service: 'Data',
        subGroup: `${net} - ${type}`,
        network: net,
        type: type,
        plan: item.datasize || '',
        price: finalPrice,
        status: item.status || 'On',
      };
    });

    // 2. Airtime
    addToGroup('Airtime Topup', 'phone-portrait', '#10B981', resp.airtimes, (item) => ({
      id: `airtime-${item.id}`,
      service: 'Airtime',
      network: item.network || item.name || '',
      plan: 'Airtime Topup',
      price: 100, // Reference price
      status: 'On',
    }));

    // 3. Cable
    addToGroup('Cable', 'tv', '#EF4444', resp.cablePlans, (item) => {
      const cableValue = String(item.cable || item.provider || item.network || 'Cable').toUpperCase();
      return {
        id: `cable-${item.id}`,
        service: 'Cable',
        subGroup: cableValue,
        network: cableValue,
        plan: item.plan_name || item.name || '',
        price: parseFloat(item.amount || item.price || 0),
        status: 'On',
      };
    });

    addToGroup('Recharge Card', 'card-outline', '#EC4899', resp.airtimePinPlans, (item) => ({
      id: `recharge-${item.id}`,
      service: 'Recharge Card',
      network: item.network || '',
      plan: `${item.network || ''} ${item.pinsize || 'PIN'}`,
      price: parseFloat(item.amount || item.price || 0),
      status: 'On',
    }));

    // 5. Electricity
    addToGroup('Electricity', 'flash', '#F59E0B', resp.electricityTokens, (item) => ({
      id: `elect-${item.id}`,
      service: 'Electricity',
      plan: item.name || 'Electricity Token',
      price: 0,
      status: 'On',
    }));

    // 6. Exam
    addToGroup('Exam', 'school', '#14B8A6', resp.examPins, (item) => ({
      id: `exam-${item.id}`,
      service: 'Exam PIN',
      plan: item.name || '',
      price: parseFloat(item.amount || item.price || 0),
      status: 'On',
    }));

    return result;
  };

  const getNetworkColor = (network: string) => {
    const net = network.toUpperCase();
    if (net.includes('MTN')) return '#FBBF24'; // Yellow
    if (net.includes('GLO')) return '#22C55E'; // Green
    if (net.includes('AIRTEL')) return '#EF4444'; // Red
    if (net.includes('9MOBILE')) return '#064E3B'; // Dark Green
    return primary;
  };

  const filteredItems = React.useMemo(() => {
    const group = groups.find(g => g.category === selectedCategory);
    if (!group) return [];
    
    if (!searchQuery) return group.items;
    
    const query = searchQuery.toLowerCase();
    return group.items.filter(item => 
      (item.plan || '').toLowerCase().includes(query) ||
      (item.network || '').toLowerCase().includes(query) ||
      (item.type || '').toLowerCase().includes(query) ||
      (item.subGroup || '').toLowerCase().includes(query)
    );
  }, [groups, selectedCategory, searchQuery]);

  const renderItem = (item: PricingItem, index: number) => {
    const previousItem = filteredItems[index - 1];
    const showSubHeader = item.subGroup && item.subGroup !== previousItem?.subGroup;
    const netColor = getNetworkColor(item.network || '');

    return (
      <Animated.View 
        key={item.id} 
        entering={FadeInDown.delay(index * 50).duration(400)}
      >
        {showSubHeader && (
          <View style={[styles.subGroupHeader, { backgroundColor: colors.inputBg }]}>
            <Text style={[styles.subGroupTitle, { color: primary }]}>{item.subGroup}</Text>
          </View>
        )}
        <View style={[styles.priceCard, { backgroundColor: colors.surface, borderLeftColor: netColor }]}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Text style={[styles.planName, { color: colors.textPrimary }]} numberOfLines={1}>
                {item.plan || item.type || item.network || item.service}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {item.network && item.service !== 'Cable' && item.service !== 'Electricity' && item.service !== 'Exam PIN' && (
                <View style={[styles.netBadge, { backgroundColor: netColor + '20' }]}>
                  <Text style={[styles.netText, { color: netColor }]}>{item.network}</Text>
                </View>
              )}
              {item.type && item.service === 'Data' && (
                <Text style={[styles.planMeta, { color: colors.textSecondary, marginLeft: 8 }]}>
                  {item.type}
                </Text>
              )}
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.planPrice, { color: colors.textPrimary }]}>
              ₦{item.price.toLocaleString()}
            </Text>
            <Text style={[styles.priceLabel, { color: colors.textSecondary }]}>Price</Text>
          </View>
        </View>
      </Animated.View>
    );
  };

  const renderSkeleton = () => {
    return Array(6).fill(0).map((_, index) => (
      <Animated.View 
        key={`skeleton-${index}`}
        entering={FadeInDown.delay(index * 100).duration(400)}
        style={[styles.priceCard, { backgroundColor: colors.surface, borderLeftColor: colors.border, opacity: 0.6 }]}
      >
        <View style={{ flex: 1 }}>
          <View style={{ width: '60%', height: 16, backgroundColor: colors.border, borderRadius: 4, marginBottom: 8 }} />
          <View style={{ width: '40%', height: 12, backgroundColor: colors.border, borderRadius: 4 }} />
        </View>
        <View style={{ width: 60, height: 20, backgroundColor: colors.border, borderRadius: 4 }} />
      </Animated.View>
    ));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Hero Header */}
      <LinearGradient
        colors={[primary, primary + 'CC']}
        style={styles.heroBanner}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.heroContent}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Pricing & Rates</Text>
            <Text style={styles.heroDesc}>Check the latest service rates instantly</Text>
          </View>
          <TouchableOpacity 
            style={styles.refreshBtn}
            onPress={() => loadPricing(true)}
          >
            <Ionicons name="refresh" size={20} color="white" />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={[styles.searchContainer, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
          <Ionicons name="search" size={18} color="white" />
          <TextInput
            placeholder="Search plans, networks..."
            placeholderTextColor="rgba(255,255,255,0.6)"
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="white" />
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {/* Categories Tabs */}
      <View style={{ backgroundColor: colors.surface }}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {groups.map(group => (
            <TouchableOpacity
              key={group.category}
              onPress={() => setSelectedCategory(group.category)}
              style={[
                styles.tabItem,
                selectedCategory === group.category && { backgroundColor: primary + '15', borderColor: primary }
              ]}
            >
              <Ionicons 
                name={group.icon as any} 
                size={16} 
                color={selectedCategory === group.category ? primary : colors.textSecondary} 
              />
              <Text style={[
                styles.tabText, 
                { color: selectedCategory === group.category ? primary : colors.textSecondary }
              ]}>
                {group.category}
              </Text>
              <View style={[
                styles.tabBadge, 
                { backgroundColor: selectedCategory === group.category ? primary : colors.border }
              ]}>
                <Text style={styles.tabBadgeText}>{group.items.length}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadPricing(true)} tintColor={primary} />}
      >
        {isFetching ? (
          <View style={{ padding: 16 }}>
            {renderSkeleton()}
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={64} color={colors.border} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No results found</Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>Try adjusting your search or category</Text>
          </View>
        ) : (
          filteredItems.map((item, index) => renderItem(item, index))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContainer: { padding: 16, paddingBottom: 40 },
  heroBanner: {
    paddingTop: 60,
    paddingBottom: 25,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: 'white',
  },
  heroDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    height: 48,
    borderRadius: 15,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  tabsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  tabBadge: {
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: 'white',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    padding: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 16,
  },
  emptyDesc: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  subGroupHeader: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginVertical: 12,
  },
  subGroupTitle: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  priceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  planName: {
    fontSize: 15,
    fontWeight: '700',
  },
  activeBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 8,
  },
  activeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10B981',
  },
  netBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  netText: {
    fontSize: 10,
    fontWeight: '800',
  },
  planMeta: {
    fontSize: 12,
  },
  planPrice: {
    fontSize: 17,
    fontWeight: '900',
  },
  priceLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
});
