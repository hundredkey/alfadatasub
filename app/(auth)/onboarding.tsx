import React from 'react';
import { useThemeStore } from '../../store/useThemeStore';

// Onboarding Layouts
import DefaultOnboarding from '../../components/auth/onboarding/DefaultOnboarding';
import ModernOnboarding from '../../components/auth/onboarding/ModernOnboarding';
import ClassicOnboarding from '../../components/auth/onboarding/ClassicOnboarding';
import CompactOnboarding from '../../components/auth/onboarding/CompactOnboarding';
import MinimalOnboarding from '../../components/auth/onboarding/MinimalOnboarding';

export default function OnboardingScreen() {
  const { primary, secondary, getColors, dashboardStyle, isDarkMode, fonts } = useThemeStore();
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
      return <ModernOnboarding {...commonProps} />;
    case 'classic':
      return <ClassicOnboarding {...commonProps} />;
    case 'compact':
      return <CompactOnboarding {...commonProps} />;
    case 'minimal':
      return <MinimalOnboarding {...commonProps} />;
    default:
      return <DefaultOnboarding {...commonProps} />;
  }
}
