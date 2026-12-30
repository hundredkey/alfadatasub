import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { runWithoutAppLock } from "./appLockGuard";

export async function registerForPushNotificationsAsync() {
  if (
    !Device.isDevice ||
    Constants.appOwnership === "expo"
  ) {
    return;
  }

  let Notifications: typeof import("expo-notifications") | undefined;

  try {
    Notifications = require("expo-notifications");
  } catch (error) {
    console.warn(
      "Push notifications are not available in this environment. Use a development build instead of Expo Go.",
      error,
    );
    return;
  }

  const expoNotifications = Notifications;
  if (!expoNotifications) {
    return;
  }

  try {
    expoNotifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    if (Platform.OS === "android") {
      await expoNotifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: expoNotifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    const { status: existingStatus } =
      await expoNotifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await runWithoutAppLock(() =>
        expoNotifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
          },
        }),
      );
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.warn("Failed to get push token for push notification!");
      return;
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const token = (await expoNotifications.getExpoPushTokenAsync({ projectId }))
      .data;
    return token;
  } catch (error) {
    console.warn("Push notification setup failed.", error);
  }

  return;
}
