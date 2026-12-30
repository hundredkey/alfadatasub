import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeStore } from '../../store/useThemeStore';
import apiClient from '../../api/client';

type SummaryData = {
  Data?: { amount: number; items: { data: string; amount: number }[] };
  Airtime?: string | number;
  Cable?: string | number;
  Exam?: string | number;
  Electricity?: string | number;
  Airtimepin?: string | number;
  Datapin?: string | number;
};

type SalesResponse = {
  from: string;
  to: string;
  period: string;
  summary: SummaryData;
};

const PERIODS = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const SERVICE_META: Record<string, { icon: string; color: string }> = {
  Data: { icon: 'wifi', color: '#3B82F6' },
  Airtime: { icon: 'call', color: '#10B981' },
  Cable: { icon: 'tv', color: '#8B5CF6' },
  Exam: { icon: 'school', color: '#14B8A6' },
  Electricity: { icon: 'flash', color: '#F59E0B' },
  Airtimepin: { icon: 'card', color: '#EC4899' },
  Datapin: { icon: 'receipt', color: '#6366F1' },
};

export default function SalesAnalysisScreen() {
  const { getColors, primary, secondary } = useThemeStore();
  const colors = getColors();

  const [period, setPeriod] = useState('month');
  const [data, setData] = useState<SalesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => { fetchSales(); }, [period]);

  const fetchSales = async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.get('/user/sales', { params: { period } });
      setData(res.data);
    } catch (err) {
      console.error('Sales fetch error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const formatNum = (val: string | number | undefined) =>
    `₦${Number(val || 0).toLocaleString()}`;

  const totalAmount = data?.summary
    ? Object.entries(data.summary).reduce((acc, [key, val]) => {
        if (key === 'Data') return acc + Number((val as any)?.amount || 0);
        return acc + Number(val || 0);
      }, 0)
    : 0;

  const summaryEntries = data?.summary
    ? Object.entries(data.summary).filter(([k]) => k !== 'Data')
    : [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Gradient Header */}
      <LinearGradient colors={[primary, secondary]} style={styles.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={styles.heroIcon}>
          <Ionicons name="bar-chart" size={34} color="#FFF" />
        </View>
        <Text style={styles.heroTitle}>Sales Analysis</Text>
        <Text style={styles.heroSubtitle}>Overview of your transactions</Text>

        {/* Total */}
        {!isLoading && data && (
          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total Revenue</Text>
            <Text style={styles.totalAmount}>{formatNum(totalAmount)}</Text>
            <Text style={styles.totalPeriod}>{data.from?.slice(0, 10)} → {data.to?.slice(0, 10)}</Text>
          </View>
        )}
      </LinearGradient>

      {/* Period Tabs */}
      <View style={[styles.tabRow, { backgroundColor: colors.surface }]}>
        {PERIODS.map(p => (
          <TouchableOpacity
            key={p.key}
            style={[styles.tab, p.key === period && { backgroundColor: primary }]}
            onPress={() => setPeriod(p.key)}
          >
            <Text style={[styles.tabText, { color: p.key === period ? '#FFF' : colors.textSecondary }]}>
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <ActivityIndicator color={primary} size="large" style={{ marginTop: 60 }} />
        ) : data ? (
          <>
            {/* Data breakdown */}
            {data.summary?.Data && (
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <View style={styles.cardHeader}>
                  <View style={[styles.cardIcon, { backgroundColor: '#3B82F615' }]}>
                    <Ionicons name="wifi" size={22} color="#3B82F6" />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Data Bundles</Text>
                    <Text style={[styles.cardTotal, { color: '#3B82F6' }]}>
                      {formatNum(data.summary.Data.amount)}
                    </Text>
                  </View>
                </View>
                {data.summary.Data.items.map((item, i) => (
                  <View key={i} style={[styles.subItem, { borderTopColor: colors.border }]}>
                    <Text style={[styles.subLabel, { color: colors.textSecondary }]}>{item.data}</Text>
                    <Text style={[styles.subAmount, { color: colors.textPrimary }]}>{formatNum(item.amount)}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Other services */}
            <View style={styles.gridRow}>
              {summaryEntries.map(([key, val]) => {
                const meta = SERVICE_META[key] ?? { icon: 'receipt-outline', color: primary };
                return (
                  <View key={key} style={[styles.gridCard, { backgroundColor: colors.surface }]}>
                    <View style={[styles.gridIcon, { backgroundColor: meta.color + '15' }]}>
                      <Ionicons name={meta.icon as any} size={22} color={meta.color} />
                    </View>
                    <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>{key}</Text>
                    <Text style={[styles.gridAmount, { color: colors.textPrimary }]}>{formatNum(val as any)}</Text>
                  </View>
                );
              })}
            </View>

            {summaryEntries.length === 0 && !data.summary?.Data && (
              <View style={styles.emptyBox}>
                <Ionicons name="analytics-outline" size={60} color={colors.textSecondary} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No sales data for this period.</Text>
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: { paddingTop: 36, paddingBottom: 28, paddingHorizontal: 24, alignItems: 'center' },
  heroIcon: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  heroTitle: { color: '#FFF', fontSize: 22, fontWeight: '900', marginBottom: 4 },
  heroSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '500' },
  totalBox: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    padding: 16,
    marginTop: 20,
    alignItems: 'center',
    width: '100%',
  },
  totalLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  totalAmount: { color: '#FFF', fontSize: 32, fontWeight: '900', marginTop: 4 },
  totalPeriod: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 4 },
  tabRow: {
    flexDirection: 'row',
    margin: 16,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  tabText: { fontSize: 14, fontWeight: '700' },
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  card: {
    borderRadius: 20, padding: 16, marginBottom: 16,
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.03, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardIcon: { width: 44, height: 44, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  cardTotal: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  subItem: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 10, borderTopWidth: 1,
  },
  subLabel: { fontSize: 13, fontWeight: '500', flex: 1 },
  subAmount: { fontSize: 13, fontWeight: '700' },
  gridRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  gridCard: {
    width: '47%', padding: 16, borderRadius: 18,
    elevation: 1, shadowColor: '#000', shadowOpacity: 0.03, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8,
    alignItems: 'flex-start',
  },
  gridIcon: { width: 44, height: 44, borderRadius: 13, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  gridLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  gridAmount: { fontSize: 18, fontWeight: '900' },
  emptyBox: { alignItems: 'center', marginTop: 60, gap: 12 },
  emptyText: { fontSize: 15, fontWeight: '600' },
});
