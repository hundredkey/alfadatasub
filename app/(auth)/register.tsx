import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useThemeStore } from '../../store/useThemeStore';

// Register Layouts
import ClassicRegister from '../../components/auth/register/ClassicRegister';
import CompactRegister from '../../components/auth/register/CompactRegister';
import DefaultRegister from '../../components/auth/register/DefaultRegister';
import MinimalRegister from '../../components/auth/register/MinimalRegister';
import ModernRegister from '../../components/auth/register/ModernRegister';

function extractRefFromUrl(url?: string | null): string {
  if (!url) return '';
  try {
    const match = url.match(/[?&](?:ref|referral|refer_by)=([^&#]+)/i);
    if (match?.[1]) {
      return decodeURIComponent(match[1]).trim();
    }
  } catch {
    // Ignore malformed URLs
  }
  return '';
}

export default function RegisterScreen() {
  const params = useLocalSearchParams<{
    ref?: string | string[];
    referral?: string | string[];
    refer_by?: string | string[];
  }>();
  const rawParam = params.ref ?? params.referral ?? params.refer_by;
  const paramRef = (Array.isArray(rawParam) ? rawParam[0] : rawParam || '').trim();

  const [initialReferralCode, setInitialReferralCode] = useState(paramRef);

  useEffect(() => {
    if (paramRef) {
      setInitialReferralCode(paramRef);
    }
  }, [paramRef]);

  useEffect(() => {
    let active = true;
    Linking.getInitialURL()
      .then((url) => {
        if (!active) return;
        const code = extractRefFromUrl(url);
        if (code) setInitialReferralCode((prev) => prev || code);
      })
      .catch(() => {});

    const sub = Linking.addEventListener('url', ({ url }) => {
      const code = extractRefFromUrl(url);
      if (code) setInitialReferralCode(code);
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const { primary, secondary, getColors, dashboardStyle, isDarkMode, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();

  const commonProps = {
    colors,
    primary,
    secondary,
    isDarkMode,
    dashboardStyle,
    fonts,
    initialReferralCode,
  };

  switch (dashboardStyle) {
    case 'modern':
      return <ModernRegister {...commonProps} />;
    case 'classic':
      return <ClassicRegister {...commonProps} />;
    case 'compact':
      return <CompactRegister {...commonProps} />;
    case 'minimal':
      return <MinimalRegister {...commonProps} />;
    default:
      return <DefaultRegister {...commonProps} />;
  }
}
