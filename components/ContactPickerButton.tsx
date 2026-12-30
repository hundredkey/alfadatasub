import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import { useAlertStore } from '../store/useAlertStore';
import { runWithoutAppLock } from '../utils/appLockGuard';

type Props = {
  onSelect: (phone: string, name?: string) => void;
  color?: string;
  size?: number;
};

export default function ContactPickerButton({ onSelect, color = '#6B7280', size = 22 }: Props) {
  const { showAlert } = useAlertStore();

  const pickContact = async () => {
    try {
      const { status } = await runWithoutAppLock(() => Contacts.requestPermissionsAsync());
      if (status !== 'granted') {
        showAlert({
          title: 'Permission Denied',
          message: 'Please allow contact permissions in your phone settings to use this feature.',
          type: 'warning',
        });
        return;
      }

      const selected = await runWithoutAppLock(() => Contacts.Contact.presentPicker());
      if (!selected) {
        return;
      }

      const details = await selected.getDetails([
        Contacts.ContactField.FULL_NAME,
        Contacts.ContactField.PHONES,
      ]);

      const phones = details?.phones ?? [];
      const rawNumber = phones.find((p) => p?.number)?.number || '';
      if (!rawNumber) {
        showAlert({
          title: 'No Phone Number',
          message: 'The selected contact does not have a phone number.',
          type: 'info',
        });
        return;
      }

      let rawPhone = rawNumber.replace(/[\s\-()]/g, '');
      if (rawPhone.startsWith('+234')) rawPhone = '0' + rawPhone.slice(4);
      if (rawPhone.startsWith('234') && rawPhone.length === 13) rawPhone = '0' + rawPhone.slice(3);
      onSelect(rawPhone, details?.fullName || undefined);
    } catch (error) {
      console.warn('Contact picker failed:', error);
      showAlert({
        title: 'Contacts Unavailable',
        message: 'Unable to open contacts. Please check contact permissions in your phone settings.',
        type: 'warning',
      });
    }
  };

  return (
    <TouchableOpacity
      onPress={pickContact}
      style={{ padding: 6 }}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Ionicons name="person-outline" size={size} color={color} />
    </TouchableOpacity>
  );
}
