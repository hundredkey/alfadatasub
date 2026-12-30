import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useThemeStore } from '../../store/useThemeStore';
import { useCallSubAvailability } from '../../utils/callSub';


export default function ServicesDirectory() {
  const router = useRouter();
  const { primary, isDarkMode, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();
  const { hasCallSubPlans } = useCallSubAvailability();

  const categories = [
    {
      title: 'Telecom & Data',
      services: [
        { icon: 'phone-portrait', color: '#10B981', title: 'Airtime', route: '/services/airtime', desc: 'Top up any phone' },
        ...(hasCallSubPlans
          ? [{ icon: 'call', color: '#7C3AED', title: 'Call Subscription', route: '/services/call-sub', desc: 'Call bundle plans' }]
          : []),
        { icon: 'wifi', color: '#3B82F6', title: 'Data Bundle', route: '/services/data', desc: 'Direct data subs' },
        { icon: 'card', color: '#8B5CF6', title: 'Recharge PIN', route: '/services/recharge-pin', desc: 'Airtime PINs' },
        { icon: 'layers', color: '#10B981', title: 'Bulk', route: '/services/bulk', desc: 'Multi-contact' },
        { icon: 'chatbubbles', color: '#EC4899', title: 'Bulk SMS', route: '/services/sms', desc: 'Send SMS' },
        { icon: 'repeat', color: '#F97316', title: 'Airtime2Cash', route: '/services/airtime-swap', desc: 'Airtime to Cash' },
        { icon: 'calendar-number', color: '#8B5CF6', title: 'Schedule', route: '/services/scheduler', desc: 'Recurring Topup' },
      ]
    },
    {
      title: 'Utility Bills',
      services: [
        { icon: 'flash', color: '#F59E0B', title: 'Electricity', route: '/services/electricity', desc: 'Tokens' },
        { icon: 'tv', color: '#EF4444', title: 'Cable TV', route: '/services/cable', desc: 'DStv, GOtv...' },
      ]
    },
    {
      title: 'Education',
      services: [
        { icon: 'school', color: '#14B8A6', title: 'Exam Pins', route: '/services/exam', desc: 'WAEC, NECO' },
      ]
    },
    {
      title: 'Financial',
      services: [
        { icon: 'paper-plane', color: '#F97316', title: 'Transfer', route: '/services/transfer', desc: 'Bank Send' },
        { icon: 'pricetag', color: '#10B981', title: 'Pricing', route: '/services/pricing', desc: 'Service Rates' },
      ]
    }
  ];

  const styles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    categoryWrap: { marginBottom: 32 },
    categoryTitle: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 16, marginLeft: 4, fontFamily: fonts.extraBold },
    gridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    serviceCard: { width: '31%', borderRadius: 24, paddingVertical: 20, paddingHorizontal: 8, alignItems: 'center', borderWidth: 1, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8 },
    iconBox: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
    serviceTitle: { fontSize: 12, fontWeight: '800', textAlign: 'center', marginBottom: 4, fontFamily: fonts.bold },
    serviceDesc: { fontSize: 9, textAlign: 'center', lineHeight: 12, opacity: 0.7, fontFamily: fonts.regular },
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {categories.map((cat, idx) => (
          <View key={idx} style={styles.categoryWrap}>
            <Text style={[styles.categoryTitle, { color: colors.textSecondary }]}>{cat.title}</Text>
            <View style={styles.gridContainer}>
              {cat.services.map((service, sidx) => (
                <TouchableOpacity
                  key={sidx}
                  style={[styles.serviceCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => service.route && router.push(service.route as any)}
                >
                  <View style={[styles.iconBox, { backgroundColor: `${service.color}15` }]}>
                    <Ionicons name={service.icon as any} size={24} color={service.color} />
                  </View>
                  <Text style={[styles.serviceTitle, { color: colors.textPrimary }]}>{service.title}</Text>
                  <Text style={[styles.serviceDesc, { color: colors.textSecondary }]}>{service.desc}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
