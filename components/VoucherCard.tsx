import React from 'react';
import { View, Text, StyleSheet, Image, Platform } from 'react-native';

type VoucherCardProps = {
  data: {
    business_name: string;
    ref: string;
    pin: string;
    serial: string;
    date: string;
    network: string;
    amount: string;
    load_pin: string;
    care_line: string;
  };
  getNetworkLogo: (network: string) => any;
};

export const VoucherCard: React.FC<VoucherCardProps> = ({ data, getNetworkLogo }) => {
  return (
    <View style={styles.voucherCard}>
      <Text style={styles.cardBizName} numberOfLines={1}>{data.business_name}</Text>
      
      <View style={styles.cardMain}>
        <View style={styles.cardInfo}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>REF:</Text>
            <Text style={styles.infoVal} numberOfLines={1}>{data.ref}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>PIN:</Text>
            <Text style={[styles.infoVal, { fontWeight: '900', fontSize: 13 }]}>{data.pin}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>S/N:</Text>
            <Text style={[styles.infoVal, { fontSize: 10 }]}>{data.serial}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Date:</Text>
            <Text style={styles.infoVal}>{data.date}</Text>
          </View>
        </View>

        <View style={styles.cardLogo}>
          {getNetworkLogo(data.network) ? (
            <Image source={getNetworkLogo(data.network)} style={styles.logoImg} />
          ) : (
            <View style={styles.logoFallback}>
              <Text style={styles.logoFallbackText}>{data.network.charAt(0)}</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.cardInstructions}>Dial {data.load_pin} | Care: {data.care_line}</Text>
        <Text style={styles.cardAmount}>₦{data.amount}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  voucherCard: {
    width: '100%',
    padding: 12,
    paddingBottom: 8,
    backgroundColor: '#FFF',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#000',
    borderRadius: 2,
  },
  cardBizName: { 
    textAlign: 'center', 
    fontSize: 14, 
    fontWeight: 'bold', 
    marginBottom: 8,
    textTransform: 'uppercase',
    fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif',
  },
  cardMain: { flexDirection: 'row', justifyContent: 'space-between' },
  cardInfo: { flex: 1, paddingRight: 10 },
  infoRow: { flexDirection: 'row', marginBottom: 2, alignItems: 'flex-start' },
  infoLabel: { 
    width: 35, 
    fontSize: 11, 
    fontWeight: 'bold', 
    fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif' 
  },
  infoVal: { 
    flex: 1,
    fontSize: 11, 
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif' 
  },
  cardLogo: { width: 45, height: 45, justifyContent: 'center', alignItems: 'center' },
  logoImg: { width: '100%', height: '100%', resizeMode: 'contain' },
  logoFallback: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F59E0B', justifyContent: 'center', alignItems: 'center' },
  logoFallbackText: { color: '#FFF', fontWeight: 'bold' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 },
  cardInstructions: { 
    fontSize: 8.5, 
    fontWeight: '700', 
    opacity: 0.8,
    fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif' 
  },
  cardAmount: { 
    fontSize: 16, 
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif' 
  }
});
