import { Redirect } from 'expo-router';
import { useAuthStore } from '../store/useAuthStore';
import React from 'react';

export default function Index() {
  const { token, user, lastEmail } = useAuthStore();

  if (token && user) {
    return <Redirect href="/(tabs)" />;
  }

  if (lastEmail) {
    return <Redirect href="/(auth)/pin-entry" />;
  }

  return <Redirect href="/(auth)/login" />;
}