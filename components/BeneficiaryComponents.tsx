import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable, ScrollView, Modal, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';
import { useAlertStore } from '../store/useAlertStore';
import { Config } from '../constants/Config';

export type Beneficiary = {
  name: string;
  phone: string;
  subtitle?: string;
};

interface DropdownProps {
  visible: boolean;
  beneficiaries: Beneficiary[];
  onSelect: (b: Beneficiary) => void;
  searchText: string;
  onViewAll?: () => void;
}

interface ManageModalProps {
  visible: boolean;
  onClose: () => void;
  beneficiaries: Beneficiary[];
  isLoading: boolean;
  onDelete: (phone: string) => void;
  onSelect: (b: Beneficiary) => void;
}

const getAvatarColor = (name: string) => {
  const colors = ['#3B82F6', '#10B981', '#6366F1', '#F59E0B', '#EF4444', '#8B5CF6'];
  if (!name) return colors[0];
  const index = name.length % colors.length;
  return colors[index];
};

const getInitials = (name: string) => {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2 && parts[0][0] && parts[1][0]) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return parts[0] ? parts[0][0].toUpperCase() : '?';
};

export const BeneficiaryDropdown: React.FC<DropdownProps> = ({ visible, beneficiaries, onSelect, searchText, onViewAll }) => {
  const { getColors, primary, fonts, isDarkMode } = useThemeStore();
  const colors = getColors();

  if (!visible || !beneficiaries || beneficiaries.length === 0) return null;

  const filtered = beneficiaries.filter(b => 
    b.phone.includes(searchText) || b.name.toLowerCase().includes(searchText.toLowerCase())
  ); 

  if (filtered.length === 0) return null;

  const dashboardStyles = StyleSheet.create({
    dropdown: {
      position: 'absolute',
      top: 64, 
      left: 0,
      right: 0,
      borderRadius: 20,
      borderWidth: 1,
      zIndex: 9999,
      shadowColor: '#000',
      shadowOpacity: 0.1,
      shadowRadius: 15,
      elevation: 8,
      padding: 8
    },
    dropHeader: {
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 4
    },
    dropHeaderText: {
      fontSize: 11,
      fontFamily: fonts.bold,
      textTransform: 'uppercase',
      letterSpacing: 1,
      opacity: 0.6
    },
    dropdownItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 12,
    },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12
    },
    avatarText: {
      fontSize: 14,
      fontFamily: fonts.bold,
    },
    dropDetails: {
      flex: 1
    },
    dropName: {
      fontSize: 15,
      fontFamily: fonts.bold,
      marginBottom: 2
    },
    dropPhone: {
      fontSize: 12,
      fontFamily: fonts.medium,
    },
    dropSubtitle: {
      fontSize: 11,
      fontFamily: fonts.medium,
      opacity: 0.7
    },
    viewAllDropBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 12,
      borderTopWidth: 1,
      gap: 8
    },
    viewAllDropText: {
      fontSize: 13,
      fontFamily: fonts.bold,
    },
  });

  const renderHighlightedText = (text: string, highlight: string) => {
    if (!highlight || !text.includes(highlight)) {
      return <Text style={[dashboardStyles.dropPhone, { color: colors.textSecondary }]}>{text}</Text>;
    }
    const parts = text.split(new RegExp(`(${highlight})`, 'gi'));
    return (
      <Text style={[dashboardStyles.dropPhone, { color: colors.textSecondary }]}>
        {parts.map((part, i) => 
          part.toLowerCase() === highlight.toLowerCase() ? 
            <Text key={i} style={{ color: '#10B981', fontWeight: '900', fontFamily: fonts.extraBold }}>{part}</Text> : 
            part
        )}
      </Text>
    );
  };

  return (
    <View style={[dashboardStyles.dropdown, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={dashboardStyles.dropHeader}>
        <Text style={[dashboardStyles.dropHeaderText, { color: colors.textSecondary }]}>Recents</Text>
      </View>
      
      <ScrollView
        style={{ maxHeight: 260 }}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={true}
      >
        {filtered.map((b, i) => (
          <TouchableOpacity 
            key={i} 
            style={[dashboardStyles.dropdownItem, i < filtered.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 0.5 }]}
            onPress={() => onSelect(b)}
            delayPressIn={0}
          >
            <View style={[dashboardStyles.iconWrap, { backgroundColor: getAvatarColor(b.name) + '15' }]}>
               <Text style={[dashboardStyles.avatarText, { color: getAvatarColor(b.name) }]}>{getInitials(b.name)}</Text>
            </View>
            <View style={dashboardStyles.dropDetails}>
              <Text style={[dashboardStyles.dropName, { color: colors.textPrimary }]}>{b.name}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {renderHighlightedText(b.phone, searchText)}
                {b.subtitle && (
                  <>
                    <Text style={{ color: colors.border, fontSize: 10 }}>•</Text>
                    <Text style={[dashboardStyles.dropSubtitle, { color: colors.textSecondary }]}>{b.subtitle}</Text>
                  </>
                )}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.border} />
          </TouchableOpacity>
        ))}
      </ScrollView>
      
      {onViewAll && (
        <TouchableOpacity 
          style={[dashboardStyles.viewAllDropBtn, { borderTopColor: colors.border }]} 
          onPress={onViewAll}
        >
          <Text style={[dashboardStyles.viewAllDropText, { color: isDarkMode ? '#FFFFFF' : primary }]}>Manage Beneficiaries</Text>
          <Ionicons name="settings-outline" size={14} color={primary} />
        </TouchableOpacity>
      )}
    </View>
  );
};

export const BeneficiaryManageModal: React.FC<ManageModalProps> = ({ visible, onClose, beneficiaries, onDelete, isLoading, onSelect }) => {
  const { getColors, primary, fonts, isDarkMode } = useThemeStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const dashboardStyles = StyleSheet.create({
    modalBg: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'flex-end'
    },
    modalContent: {
      borderTopLeftRadius: 32,
      borderTopRightRadius: 32,
      padding: 24,
      minHeight: '40%',
      maxHeight: '80%'
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '800',
      fontFamily: fonts.bold
    },
    closeBtn: {
      padding: 4
    },
    emptyState: {
      alignItems: 'center',
      paddingVertical: 64
    },
    emptyText: {
      marginTop: 12,
      fontSize: 15,
      fontWeight: '500',
      fontFamily: fonts.medium
    },
    list: {
      flexGrow: 0
    },
    listItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      borderBottomWidth: 1
    },
    itemMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center'
    },
    itemIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 16
    },
    avatarTextLarge: {
      fontSize: 16,
      fontWeight: '900',
      fontFamily: fonts.extraBold
    },
    itemName: {
      fontSize: 16,
      fontWeight: '700',
      fontFamily: fonts.bold
    },
    itemPhone: {
      fontSize: 13,
      fontFamily: fonts.regular
    },
    deleteBtn: {
      padding: 10
    }
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={dashboardStyles.modalBg}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[dashboardStyles.modalContent, { backgroundColor: colors.surface }]}>
          <View style={dashboardStyles.modalHeader}>
            <Text style={[dashboardStyles.modalTitle, { color: colors.textPrimary }]}>Beneficiaries</Text>
            <TouchableOpacity onPress={onClose} style={dashboardStyles.closeBtn}>
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <ActivityIndicator color={primary} style={{ marginVertical: 32 }} />
          ) : (!beneficiaries || beneficiaries.length === 0) ? (
            <View style={dashboardStyles.emptyState}>
              <Ionicons name="people-outline" size={48} color={colors.border} />
              <Text style={[dashboardStyles.emptyText, { color: colors.textSecondary }]}>No beneficiaries saved yet.</Text>
            </View>
          ) : (
            <ScrollView
              style={dashboardStyles.list}
              contentContainerStyle={{ paddingBottom: 24 }}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={true}
            >
              {beneficiaries.map((b, i) => (
                <View key={i} style={[dashboardStyles.listItem, { borderBottomColor: colors.border }]}>
                  <TouchableOpacity style={dashboardStyles.itemMain} onPress={() => { onSelect(b); onClose(); }}>
                    <View style={[dashboardStyles.itemIcon, { backgroundColor: getAvatarColor(b.name) + '15' }]}>
                      <Text style={[dashboardStyles.avatarTextLarge, { color: getAvatarColor(b.name) }]}>{getInitials(b.name)}</Text>
                    </View>
                    <View>
                      <Text style={[dashboardStyles.itemName, { color: colors.textPrimary }]}>{b.name}</Text>
                      <Text style={[dashboardStyles.itemPhone, { color: colors.textSecondary }]}>{b.phone} • {b.subtitle || 'Service'}</Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => {
                        showAlert({
                            title: "Delete",
                            message: "Are you sure you want to remove this beneficiary?",
                            type: 'warning',
                            buttons: [
                                { text: "Cancel", style: "cancel" },
                                { text: "Delete", style: "destructive", onPress: () => onDelete(b.phone) }
                            ]
                        });
                    }} 
                    style={dashboardStyles.deleteBtn}
                  >
                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};
