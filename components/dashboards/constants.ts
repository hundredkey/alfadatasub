import { Platform } from 'react-native';

export const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 120 : 100;

export const SERVICES = [
  { icon: 'phone-portrait', color: '#10B981', title: 'Airtime', route: '/services/airtime' },
  { icon: 'wifi', color: '#3B82F6', title: 'Data', route: '/services/data' },
  { icon: 'layers', color: '#8B5CF6', title: 'Bulk', route: '/services/bulk' },
  { icon: 'flash', color: '#F59E0B', title: 'Electricity', route: '/services/electricity' },
  { icon: 'tv', color: '#EF4444', title: 'Cable TV', route: '/services/cable' },
  { icon: 'card', color: '#EC4899', title: 'Recharge', route: '/services/recharge-pin' },
  { icon: 'school', color: '#6366F1', title: 'Exam PIN', route: '/services/exam' },
  { icon: 'repeat', color: '#F97316', title: 'Airtime2Cash', route: '/services/airtime-swap' },
  { icon: 'ellipsis-horizontal', color: '#0EA5E9', title: 'More', route: '/services' },
];
