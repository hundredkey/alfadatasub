import React from 'react';
import { useThemeStore } from '../../store/useThemeStore';

// Login Layouts
import DefaultLogin from '../../components/auth/login/DefaultLogin';
import ModernLogin from '../../components/auth/login/ModernLogin';
import ClassicLogin from '../../components/auth/login/ClassicLogin';
import CompactLogin from '../../components/auth/login/CompactLogin';
import MinimalLogin from '../../components/auth/login/MinimalLogin';

export default function LoginScreen() {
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
    fonts
  };

  switch (dashboardStyle) {
    case 'modern':
      return <ModernLogin {...commonProps} />;
    case 'classic':
      return <ClassicLogin {...commonProps} />;
    case 'compact':
      return <CompactLogin {...commonProps} />;
    case 'minimal':
      return <MinimalLogin {...commonProps} />;
    default:
      return <DefaultLogin {...commonProps} />;
  }
}
