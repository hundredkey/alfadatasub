import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NotificationItem from '../../components/NotificationItem';
import NotificationPopup from '../../components/NotificationPopup';
import { Notification, useNotificationStore } from '../../store/useNotificationStore';
import { useThemeStore } from '../../store/useThemeStore';

export default function NotificationsScreen() {
  const router = useRouter();
  const { notifications, isLoading, fetchNotifications } = useNotificationStore();
  const { getColors, primary, fonts: storeFonts, isDarkMode } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();

  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [])
  );

  const handleNotificationPress = (notification: Notification) => {
    setSelectedNotification(notification);
  };

  const notificationStyles = StyleSheet.create({
    safeArea: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    backBtn: {
      width: 40,
      height: 40,
      justifyContent: 'center',
      alignItems: 'flex-start',
    },
    title: {
      fontSize: 20,
      fontWeight: '800',
      fontFamily: fonts.extraBold,
    },
    loaderContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    listContent: {
      paddingBottom: 24,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 40,
    },
    emptyIconWrap: {
      width: 120,
      height: 120,
      borderRadius: 60,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 24,
    },
    emptyTitle: {
      fontSize: 22,
      fontWeight: '800',
      marginBottom: 8,
      textAlign: 'center',
      fontFamily: fonts.extraBold,
    },
    emptySub: {
      fontSize: 15,
      textAlign: 'center',
      lineHeight: 22,
      marginBottom: 32,
      fontFamily: fonts.medium,
    },
    refreshBtn: {
      paddingHorizontal: 32,
      paddingVertical: 14,
      borderRadius: 16,
    },
    refreshBtnText: {
      color: '#FFF',
      fontSize: 16,
      fontWeight: '700',
      fontFamily: fonts.bold,
    },
  });

  const renderEmpty = () => (
    <View style={notificationStyles.emptyContainer}>
      <View style={[notificationStyles.emptyIconWrap, { backgroundColor: colors.inputBg }]}>
        <Ionicons name="notifications-off-outline" size={60} color={colors.textSecondary} />
      </View>
      <Text style={[notificationStyles.emptyTitle, { color: colors.textPrimary }]}>No Notifications Yet</Text>
      <Text style={[notificationStyles.emptySub, { color: colors.textSecondary }]}>
        When you receive messages or updates, they will appear here.
      </Text>
      <TouchableOpacity style={[notificationStyles.refreshBtn, { backgroundColor: primary }]} onPress={fetchNotifications}>
        <Text style={notificationStyles.refreshBtnText}>Refresh</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[notificationStyles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />

      {/* Notifications List */}
      {isLoading && !notifications.length ? (
        <View style={notificationStyles.loaderContainer}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item, index) => `${item.updated_at}-${index}`}
          renderItem={({ item }) => (
            <NotificationItem notification={item} onPress={() => handleNotificationPress(item)} />
          )}
          contentContainerStyle={[notificationStyles.listContent, !notifications.length && { flex: 1 }]}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={fetchNotifications} tintColor={primary} />
          }
        />
      )}

      {/* Detail Modal */}
      <NotificationPopup notification={selectedNotification} onClose={() => setSelectedNotification(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
