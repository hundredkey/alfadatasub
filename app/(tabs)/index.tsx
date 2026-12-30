import React, { useCallback, useEffect, useState } from 'react';
import { View, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import apiClient from '../../api/client';
import { useNotificationStore, Notification } from '../../store/useNotificationStore';
import NotificationPopup from '../../components/NotificationPopup';

// Dashboard Layouts
import DefaultDashboard from '../../components/dashboards/DefaultDashboard';
import ModernDashboard from '../../components/dashboards/ModernDashboard';
import ClassicDashboard from '../../components/dashboards/ClassicDashboard';
import CompactDashboard from '../../components/dashboards/CompactDashboard';
import MinimalDashboard from '../../components/dashboards/MinimalDashboard';

// Dashboard Layouts
export default function DashboardScreen() {
  const {
    user,
    setUser,
    cachedTransactions,
    setCachedTransactions, showLoginPopup, consumeLoginPopup } = useAuthStore();
  const { primary, secondary, getColors, dashboardStyle, fetchTheme, isDarkMode, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();
  const { notifications, fetchNotifications, lastSeenTimestamp, setLastSeen , hasFetched } = useNotificationStore();

  const [refreshing, setRefreshing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [popupNotification, setPopupNotification] = useState<Notification | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<any[]>(cachedTransactions || []);

  useEffect(() => {
    if (cachedTransactions && cachedTransactions.length > 0 && recentTransactions.length === 0) {
      setRecentTransactions(cachedTransactions);
    }
  }, [cachedTransactions]);

  const fetchUserProfile = async () => {
    try {
      const response = await apiClient.get('/get-user');
      if (response.data) setUser(response.data);
    } catch (error) {
      console.error('Failed to fetch user', error);
    }
  };

  const fetchRecentTransaction = async () => {
    try {
      // Use the same endpoint and data extraction logic as the working transactions page
      const response = await apiClient.get('/get-transactions?page=1');
      const apiData = response.data;
      const rawData = apiData?.data?.data || apiData?.data || (Array.isArray(apiData) ? apiData : []);

      if (rawData && rawData.length > 0) {
        const parsedTxns = rawData.slice(0, 4).map((latest: any) => {
          const categoryName = String(latest?.servicename || 'Other');
          const isCredit = categoryName.toLowerCase().includes('fund') || Number(latest.newbal) > Number(latest.oldbal);
          return {
            id: latest.id || latest.tId || Math.random().toString(),
            type: latest.servicedesc || latest.servicename || latest.type || 'Transaction',
            amount: `${Number(latest.amount).toLocaleString()}`,
            date: latest.date ? new Date(latest.date).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Recent',
            isCredit: isCredit,
            status: latest.tStatus || latest.status || 'Success',
            rawItem: JSON.stringify(latest)
          };
        });
        setRecentTransactions(parsedTxns);
        setCachedTransactions(parsedTxns);
      }
    } catch (error) {
      console.error('Failed to fetch recent txn', error);
    }
  };

  const syncDashboardData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setIsSyncing(true);
    try {
      await Promise.all([
        fetchUserProfile(),
        fetchRecentTransaction(),
        fetchNotifications(),
        ...(isManual ? [fetchTheme()] : []),
      ]);
    } catch (e) {
      console.error('Dashboard sync error', e);
    } finally {
      setIsSyncing(false);
      if (isManual) setRefreshing(false);
    }
  };

  const onRefresh = async () => {
    await syncDashboardData(true);
  };

  useFocusEffect(
    useCallback(() => {
      syncDashboardData(false);
    }, [])
  );

  // Trigger popup notification on every dashboard visit (matches 'both' or 'popup')
  useEffect(() => {
    if (!hasFetched || !showLoginPopup) return;
    if (Array.isArray(notifications) && notifications.length > 0) {
      const popup = notifications.find((n) => {
        const mf = (n.msgfor || 'both').toLowerCase().trim();
        return mf === 'both' || mf === 'popup';
      });
      setPopupNotification(popup || null);
    } else {
      setPopupNotification(null);
    }
    consumeLoginPopup?.();
  }, [notifications, hasFetched, showLoginPopup, consumeLoginPopup]);


  const handleClosePopup = () => {
    setPopupNotification(null);
  };

  const formatCurrency = (amount: string | undefined | null) => {
    if (!amount) return '0.00';
    const num = parseFloat(amount);
    return isNaN(num) ? '0.00' : num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const getNetworkLogo = (text: string) => {
    if (!text) return null;
    const lower = text.toLowerCase();
    if (lower.includes('mtn')) return require('../../assets/images/networks/mtn.png');
    if (lower.includes('glo')) return require('../../assets/images/networks/glo.png');
    if (lower.includes('airtel')) return require('../../assets/images/networks/airtel.png');
    if (lower.includes('9mobile') || lower.includes('9 mobile')) return require('../../assets/images/networks/9mobile.png');
    return null;
  };

  const dashboardProps = {
    user,
    colors,
    primary,
    secondary,
    recentTransactions,
    refreshing,
    isSyncing,
    onRefresh,
    formatCurrency,
    getNetworkLogo,
    isDarkMode,
    fonts,
  };

  const renderDashboard = () => {
    switch (dashboardStyle) {
      case 'modern': return <ModernDashboard  {...dashboardProps} />;
      case 'classic': return <ClassicDashboard {...dashboardProps} />;
      case 'compact': return <CompactDashboard {...dashboardProps} />;
      case 'minimal': return <MinimalDashboard {...dashboardProps} />;
      default: return <DefaultDashboard  {...dashboardProps} />;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {renderDashboard()}
      <NotificationPopup notification={popupNotification} onClose={handleClosePopup} />
    </View>
  );
}
