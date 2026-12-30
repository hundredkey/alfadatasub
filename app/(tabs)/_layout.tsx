import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Platform } from "react-native";
import { useThemeStore } from "../../store/useThemeStore";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

export default function TabLayout() {
  const { primary: primaryColor, getColors, isDarkMode, fonts } = useThemeStore();
  const colors = getColors();
  const insets = useSafeAreaInsets();

  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const activeColor = isDarkMode ? "#60A5FA" : "#0A0E5C";
  const inactiveColor = isDarkMode ? "#94A3B8" : "#64748B";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: inactiveColor,
        headerShown: false,
        tabBarStyle: {
          backgroundColor: isDarkMode ? "#0F172A" : "#FFFFFF",
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom + 4,
          paddingTop: 8,
          borderTopWidth: 1,
          borderTopColor: isDarkMode ? "#1E293B" : "#F1F5F9",
          elevation: 10,
          shadowColor: "#000",
          shadowOpacity: 0.05,
          shadowOffset: { width: 0, height: -2 },
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontWeight: "700",
          fontSize: 11,
          fontFamily: fonts.semiBold,
          marginTop: 2,
        },
      }}
    >
      {/* 1. Home */}
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={24}
              color={color}
            />
          ),
        }}
        listeners={{ tabPress: handlePress }}
      />

      {/* 2. Services */}
      <Tabs.Screen
        name="services"
        options={{
          title: "Services",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "grid" : "grid-outline"}
              size={23}
              color={color}
            />
          ),
        }}
        listeners={{ tabPress: handlePress }}
      />

      {/* 3. History */}
      <Tabs.Screen
        name="transactions"
        options={{
          title: "History",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "time" : "time-outline"}
              size={24}
              color={color}
            />
          ),
        }}
        listeners={{ tabPress: handlePress }}
      />

      {/* 4. Earn */}
      <Tabs.Screen
        name="reward"
        options={{
          title: "Earn",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "gift" : "gift-outline"}
              size={24}
              color={color}
            />
          ),
        }}
        listeners={{ tabPress: handlePress }}
      />

      {/* 5. Profile */}
      <Tabs.Screen
        name="settings"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={24}
              color={color}
            />
          ),
        }}
        listeners={{ tabPress: handlePress }}
      />
    </Tabs>
  );
}
