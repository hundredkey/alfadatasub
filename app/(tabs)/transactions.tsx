import React, { useCallback, useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, Platform, StatusBar, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl, Modal, Image } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import apiClient from '../../api/client';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getProviderLogo } from '../../utils/providerLogos';
import { isNetworkError } from '../../utils/offlineAuth';


interface Transaction {
  id: string;
  type: string;
  category: string;
  amount: string;
  date: string;
  status: string;
  icon: any;
  color: string;
  isCredit: boolean;
  rawItem: string;
  reference?: string;
  oldBalance?: string;
  newBalance?: string;
  serviceName?: string;
}

export default function TransactionsScreen() {
  const router = useRouter();
  const { search } = useLocalSearchParams();
  const { isDarkMode, getColors, primary, fonts } = useThemeStore();
  const colors = getColors();

  const [filters, setFilters] = useState<string[]>(['All', 'Money In', 'Money Out']);
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState((search as string) || '');

  const [filterStatus, setFilterStatus] = useState('All');
  const [filterDate, setFilterDate] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios'); // Keep picker open on iOS typically, but we'll manage it seamlessly 
    if (selectedDate) {
      if (Platform.OS === 'android') setShowDatePicker(false);
      const y = selectedDate.getFullYear();
      const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const d = String(selectedDate.getDate()).padStart(2, '0');
      setFilterDate(`${y}-${m}-${d}`);
    } else {
      setShowDatePicker(false);
    }
  };

  const { cachedHistoryTransactions, setCachedHistoryTransactions } = useAuthStore();
  const isDefaultQuery =
    activeFilter === 'All' &&
    !searchQuery.trim() &&
    filterStatus === 'All' &&
    !filterDate.trim();

  const [transactions, setTransactions] = useState<Transaction[]>(
    isDefaultQuery ? cachedHistoryTransactions || [] : []
  );
  const [isLoading, setIsLoading] = useState(
    !(isDefaultQuery && cachedHistoryTransactions && cachedHistoryTransactions.length > 0)
  );
  const [refreshing, setRefreshing] = useState(false);

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const hasMountedRef = useRef(false);
  const skipInitialFocusRef = useRef(true);

  useEffect(() => {
    if (
      isDefaultQuery &&
      cachedHistoryTransactions &&
      cachedHistoryTransactions.length > 0 &&
      transactions.length === 0
    ) {
      setTransactions(cachedHistoryTransactions);
      setIsLoading(false);
    }
  }, [cachedHistoryTransactions, isDefaultQuery]);

  const fetchTransactions = async (currentFilter = activeFilter, currentQuery = searchQuery, cStatus = filterStatus, cDate = filterDate, currentPage = 1, shouldAppend = false) => {
    const isDefaultPageOne =
      currentFilter === 'All' &&
      !currentQuery.trim() &&
      cStatus === 'All' &&
      !cDate.trim() &&
      currentPage === 1;
    try {
      if (!shouldAppend && !(isDefaultPageOne && transactions.length > 0)) {
        setIsLoading(true);
      }

      let queryParams = `?page=${currentPage}`;

      if (currentQuery.trim()) {
        queryParams += `&search=${encodeURIComponent(currentQuery.trim())}`;
      } else if (currentFilter !== 'All') {
        if (currentFilter === 'Money In') queryParams += `&search=has been credited with`;
        else if (currentFilter === 'Money Out') queryParams += `&search=Purchase of`;
        else queryParams += `&search=${encodeURIComponent(currentFilter)}`;
      }

      if (cStatus !== 'All') {
        queryParams += `&tStatus=${encodeURIComponent(cStatus)}`;
      }

      if (cDate.trim().length >= 8) {
        queryParams += `&date=${encodeURIComponent(cDate.trim())}`;
      }

      const response = await apiClient.get(`/get-transactions${queryParams}`);

      // Pagination extraction
      const apiData = response.data;
      const rawData = apiData?.data?.data || apiData?.data || [];

      if (apiData?.last_page && currentPage >= apiData.last_page) {
        setHasMore(false);
      } else if (rawData.length === 0) {
        setHasMore(false);
      } else {
        setHasMore(true);
      }

      if (rawData.length > 0) {
        // Dynamically extract unique service names
        const uniqueServices = Array.from(new Set(
          rawData
            .map((item: any) => item.servicename)
            .filter((name: any) => typeof name === 'string' && name.trim().length > 0)
        )) as string[];

        setFilters(prev => {
          const combined = new Set([...prev, ...uniqueServices]);
          return Array.from(combined);
        });

        const mappedData: Transaction[] = rawData.map((item: any) => {
          const type = item.servicedesc || item.servicename || 'Transaction';
          const categoryName = item.servicename || 'Other';
          const isCredit = categoryName.toLowerCase().includes('fund') || Number(item.newbal) > Number(item.oldbal);

          let icon: any = 'swap-horizontal';
          let color = '#3B82F6';

          if (categoryName === 'Airtime') { icon = 'call'; color = '#3B82F6'; }
          else if (categoryName === 'Data') { icon = 'wifi'; color = '#3B82F6'; }
          else if (categoryName === 'Cable' || categoryName === 'Tv') { icon = 'tv'; color = '#8B5CF6'; }
          else if (categoryName === 'Electricity') { icon = 'flash'; color = '#F59E0B'; }
          else if (isCredit) { icon = 'arrow-down'; color = '#10B981'; }
          else { icon = 'paper-plane'; color = '#EF4444'; }

          return {
            id: (item.tId || item.id || Math.random()).toString(),
            type: type,
            category: categoryName,
            serviceName: String(item.servicedesc || '').toLowerCase().includes('has been credit') ? 'Wallet funding' : (item.servicename || categoryName),
            reference: item.transref || item.reference || item.tId || 'N/A',
            oldBalance: item.oldbal ? Number(item.oldbal).toLocaleString() : undefined,
            newBalance: item.newbal ? Number(item.newbal).toLocaleString() : undefined,
            amount: `${isCredit ? '+' : '-'}₦${Number(item.amount).toLocaleString()}`,
            date: item.date ? new Date(item.date).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Recent',
            status: item.tStatus || item.status || 'Success',
            icon,
            color,
            isCredit,
            rawItem: JSON.stringify(item)
          };
        });

        if (shouldAppend) {
          setTransactions(prev => [...prev, ...mappedData]);
        } else {
          setTransactions(mappedData);
          if (isDefaultPageOne) {
            setCachedHistoryTransactions(mappedData);
          }
        }
      } else if (!shouldAppend) {
        setTransactions([]);
        if (isDefaultPageOne) {
          setCachedHistoryTransactions([]);
        }
      }
    } catch (error) {
      console.error("Failed to fetch transactions:", error);
      if (!shouldAppend && !isNetworkError(error)) {
        setTransactions([]);
      } else if (!shouldAppend && isDefaultPageOne && transactions.length === 0 && cachedHistoryTransactions?.length > 0) {
        setTransactions(cachedHistoryTransactions);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const delay = hasMountedRef.current ? 500 : 0;
    hasMountedRef.current = true;
    const handler = setTimeout(() => {
      setPage(1);
      fetchTransactions(activeFilter, searchQuery, filterStatus, filterDate, 1, false);
    }, delay);

    return () => clearTimeout(handler);
  }, [searchQuery, activeFilter, filterStatus, filterDate]);

  useFocusEffect(
    useCallback(() => {
      if (skipInitialFocusRef.current) {
        skipInitialFocusRef.current = false;
        return;
      }
      setPage(1);
      fetchTransactions(activeFilter, searchQuery, filterStatus, filterDate, 1, false);
    }, [activeFilter, searchQuery, filterStatus, filterDate])
  );

  const handleFilterChange = (filter: string) => {
    setActiveFilter(filter);
  };

  const onRefresh = () => {
    setRefreshing(true);
    setPage(1);
    fetchTransactions(activeFilter, searchQuery, filterStatus, filterDate, 1, false);
  };

  const handleLoadMore = () => {
    if (!isLoading && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchTransactions(activeFilter, searchQuery, filterStatus, filterDate, nextPage, true);
    }
  };



  // Backend handles search payload filtering now
  const filteredTransactions = transactions;

  const txnStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    container: { flex: 1, paddingTop: 20 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 },
    title: { fontSize: 28, fontWeight: '800', fontFamily: fonts.extraBold },
    filterMenuBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8, elevation: 2 },
    searchContainer: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, paddingHorizontal: 16, height: 52, borderRadius: 16, marginBottom: 16, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.02, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 1 },
    searchInput: { flex: 1, marginLeft: 12, fontSize: 16, fontWeight: '600', fontFamily: fonts.bold },
    filtersWrapper: { marginBottom: 16 },
    filtersScroll: { paddingHorizontal: 20, paddingRight: 40, gap: 10 },
    filterPill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1 },
    filterPillActive: { borderColor: 'transparent' },
    filterText: { fontSize: 14, fontWeight: '700', fontFamily: fonts.bold },
    filterTextActive: { color: '#FFFFFF' },
    listContainer: { paddingHorizontal: 20, paddingBottom: 40 },
    txnCard: { padding: 16, borderRadius: 20, marginBottom: 12, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.02, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10, elevation: 1 },
    iconWrap: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    txnCenter: { flex: 1 },
    txnType: { fontSize: 16, fontWeight: '700', marginBottom: 4, fontFamily: fonts.bold },
    txnDate: { fontSize: 13, fontWeight: '500', fontFamily: fonts.regular },
    txnRight: { alignItems: 'flex-end' },
    txnAmount: { fontSize: 16, fontWeight: '800', marginBottom: 6, fontFamily: fonts.extraBold },
    failedBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
    failedText: { fontSize: 11, color: '#EF4444', fontWeight: '800', fontFamily: fonts.extraBold },
    emptyState: { paddingTop: 80, alignItems: 'center' },
    emptyText: { marginTop: 16, fontSize: 16, fontWeight: '700', fontFamily: fonts.bold },
    filterBadgeIndicator: { position: 'absolute', top: 10, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#FFFFFF' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, minHeight: '50%', maxHeight: '80%', paddingHorizontal: 24, paddingBottom: 40, paddingTop: 16 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    modalTitle: { fontSize: 20, fontWeight: '800', fontFamily: fonts.extraBold },
    modalCloseBtn: { padding: 4 },
    modalSectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12, fontFamily: fonts.bold },
    modalPillsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    modalPill: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, borderWidth: 1 },
    modalPillActive: { borderColor: 'transparent' },
    modalPillText: { fontSize: 14, fontWeight: '700', fontFamily: fonts.bold },
    modalPillTextActive: { color: '#FFFFFF' },
    modalInputWrap: { flexDirection: 'row', alignItems: 'center', height: 54, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16 },
    applyBtn: { height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
    applyBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold }
  });

  const renderItem = ({ item }: { item: Transaction }) => {
    const providerLogo = getProviderLogo(item.type, item.serviceName, item.category);

    return (
      <TouchableOpacity
        style={[txnStyles.txnCard, { backgroundColor: colors.surface, shadowOpacity: isDarkMode ? 0 : 0.02 }]}
        onPress={() => router.push({ pathname: '/pages/transaction-details', params: { data: item.rawItem } } as any)}
        activeOpacity={0.7}
      >
        <View style={[txnStyles.iconWrap, { backgroundColor: isDarkMode ? colors.inputBg : `${item.color}15`, overflow: 'hidden' }]}>
          {providerLogo ? (
            <Image source={providerLogo} style={{ width: '100%', height: '100%', borderRadius: 24 }} resizeMode="cover" />
          ) : (
            <Ionicons name={item.icon} size={22} color={item.color} />
          )}
        </View>

        <View style={txnStyles.txnCenter}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
            <Text style={[txnStyles.txnType, { color: colors.textPrimary, flex: 1, marginBottom: 0 }]} numberOfLines={1}>
              {item.serviceName || item.category}
            </Text>
          </View>
          <Text style={[txnStyles.txnDate, { color: colors.textSecondary, marginBottom: 2 }]} numberOfLines={1}>{item.type}</Text>
          <Text style={[txnStyles.txnDate, { color: colors.textSecondary, marginBottom: 4 }]} numberOfLines={1}>Ref: {item.reference}</Text>

          {item.oldBalance && item.newBalance && (
            <Text style={[txnStyles.txnDate, { color: colors.textSecondary, fontSize: 11, marginBottom: 4, fontWeight: '700', fontFamily: fonts.bold }]} numberOfLines={1}>
              Bal: ₦{item.oldBalance} ➔ ₦{item.newBalance}
            </Text>
          )}
          <Text style={[txnStyles.txnDate, { color: colors.textSecondary, fontSize: 11 }]}>{item.date}</Text>
        </View>

        <View style={txnStyles.txnRight}>
          <Text style={[
            txnStyles.txnAmount,
            { color: item.isCredit ? '#10B981' : (isDarkMode ? colors.textPrimary : '#111827') }
          ]}>
            {item.amount}
          </Text>
          {(item.status?.toLowerCase() === 'failed' || item.status?.toLowerCase() === 'reversed') ? (
            <View style={[txnStyles.failedBadge, { backgroundColor: isDarkMode ? colors.inputBg : '#FEF2F2' }]}>
              <Text style={txnStyles.failedText}>{item.status}</Text>
            </View>
          ) : (
            <View style={[txnStyles.failedBadge, { backgroundColor: isDarkMode ? colors.inputBg : '#ECFDF5' }]}>
              <Text style={[txnStyles.failedText, { color: '#10B981' }]}>{item.status}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={txnStyles.safeArea}>
      <View style={txnStyles.container}>

        {/* Header Section */}
        <View style={txnStyles.header}>
          <Text style={[txnStyles.title, { color: colors.textPrimary }]}>History</Text>
          <TouchableOpacity
            style={[txnStyles.filterMenuBtn, { backgroundColor: colors.surface, position: 'relative' }]}
            onPress={() => setIsModalOpen(true)}
          >
            <Ionicons name="options-outline" size={24} color={colors.textPrimary} />
            {(filterStatus !== 'All' || filterDate !== '') && (
              <View style={txnStyles.filterBadgeIndicator} />
            )}
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={[txnStyles.searchContainer, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
          <Ionicons name="search" size={20} color={colors.textSecondary} />
          <TextInput
            style={[txnStyles.searchInput, { color: colors.textPrimary }]}
            placeholder="Search transactions..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Filter Pills */}
        <View style={txnStyles.filtersWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={txnStyles.filtersScroll}
          >
            {filters.map((filter: string) => (
              <TouchableOpacity
                key={filter}
                style={[
                  txnStyles.filterPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  activeFilter === filter && [txnStyles.filterPillActive, { backgroundColor: isDarkMode ? colors.textPrimary : '#1F2937', borderColor: isDarkMode ? colors.textPrimary : '#1F2937' }]
                ]}
                onPress={() => handleFilterChange(filter)}
              >
                <Text style={[
                  txnStyles.filterText,
                  { color: colors.textSecondary },
                  activeFilter === filter && [txnStyles.filterTextActive, { color: colors.background }]
                ]}>
                  {filter}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Transactions List */}
        {isLoading ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={primary} />
          </View>
        ) : (
          <FlatList
            data={filteredTransactions}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            contentContainerStyle={txnStyles.listContainer}
            showsVerticalScrollIndicator={false}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={isLoading && page > 1 ? <ActivityIndicator size="small" color={primary} style={{ marginVertical: 20 }} /> : null}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={primary} />
            }
            ListEmptyComponent={
              <View style={txnStyles.emptyState}>
                <Ionicons name="document-text-outline" size={64} color={colors.border} />
                <Text style={[txnStyles.emptyText, { color: colors.textSecondary }]}>No transactions found</Text>
              </View>
            }
          />
        )}
      </View>

      {/* Advanced Filter Modal */}
      <Modal
        visible={isModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsModalOpen(false)}
      >
        <View style={txnStyles.modalOverlay}>
          <View style={[txnStyles.modalContent, { backgroundColor: colors.background }]}>
            <View style={txnStyles.modalHeader}>
              <Text style={[txnStyles.modalTitle, { color: colors.textPrimary }]}>Filters</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)} style={txnStyles.modalCloseBtn}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[txnStyles.modalSectionTitle, { color: colors.textPrimary }]}>Status</Text>
              <View style={txnStyles.modalPillsContainer}>
                {['All', 'Completed', 'Failed', 'Pending', 'Refund'].map(statusOption => (
                  <TouchableOpacity
                    key={statusOption}
                    style={[
                      txnStyles.modalPill,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      filterStatus === statusOption && [txnStyles.modalPillActive, { backgroundColor: primary, borderColor: primary }]
                    ]}
                    onPress={() => setFilterStatus(statusOption)}
                  >
                    <Text style={[
                      txnStyles.modalPillText,
                      { color: colors.textSecondary },
                      filterStatus === statusOption && [txnStyles.modalPillTextActive, { color: '#FFFFFF' }]
                    ]}>
                      {statusOption}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={[txnStyles.modalSectionTitle, { color: colors.textPrimary, marginTop: 24 }]}>Date</Text>
              <View style={[txnStyles.modalInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                <Ionicons name="calendar-outline" size={20} color={colors.textSecondary} />
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 14, marginLeft: 12, justifyContent: 'center' }}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Text style={{ fontSize: 16, color: filterDate ? colors.textPrimary : colors.textSecondary, fontFamily: fonts.bold }}>
                    {filterDate || "Select specific date..."}
                  </Text>
                </TouchableOpacity>
                {filterDate.length > 0 && (
                  <TouchableOpacity onPress={() => setFilterDate('')} style={{ padding: 4 }}>
                    <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>

              {showDatePicker && (
                <DateTimePicker
                  value={filterDate ? new Date(filterDate) : new Date()}
                  mode="date"
                  display="default"
                  onChange={handleDateChange}
                  maximumDate={new Date()}
                />
              )}

              <View style={{ height: 40 }} />
            </ScrollView>

            <TouchableOpacity
              style={[txnStyles.applyBtn, { backgroundColor: primary }]}
              onPress={() => setIsModalOpen(false)}
            >
              <Text style={txnStyles.applyBtnText}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}
