import { useMutation } from "convex/react";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useRouter, type Href } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";

import { api } from "@convex/_generated/api";

/**
 * Pushes on the phone (Phase 7; the server sends them: convex/push.ts). Signed in and active,
 * the app asks once for permission, registers this phone's Expo push token, and opens what a push
 * is about when it's tapped (its `url`: a task, My Tasks for the digest, today's log for the
 * reminder), even from a cold start. iOS first (Android
 * needs a notification channel, later). A token needs the EAS project id (app.json →
 * extra.eas.projectId, set when the EAS project is created); without it, nothing registers.
 * Web: push.web.tsx (nothing to do).
 */

// A push that arrives while the app is open still shows its banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function easProjectId(): string | undefined {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined)
    ?.eas?.projectId;
  const id = typeof fromConfig === "string" ? fromConfig : Constants.easConfig?.projectId;
  return typeof id === "string" && id !== "" ? id : undefined;
}

// Pushes already opened, so the cold-start one isn't opened again on the next mount.
const opened = new Set<string>();

/** The pages a push may open: a task, My Tasks (the digest) or today's log (the reminder). */
function opensInApp(url: string): boolean {
  return /^\/tasks\/[A-Za-z0-9]+$/.test(url) || url === "/my-tasks" || url === "/logs/write";
}

/** Registers the phone and handles taps. Render once, inside the signed-in area. */
export function PushRegistration(): null {
  const savePushToken = useMutation(api.push.savePushToken);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const projectId = easProjectId();
      if (Platform.OS !== "ios" || !Device.isDevice || projectId === undefined) return;
      try {
        let { status } = await Notifications.getPermissionsAsync();
        if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
        if (status !== "granted" || cancelled) return;
        const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
        if (!cancelled) await savePushToken({ token: data });
      } catch {
        // No network, or a build that can't get a token (Expo Go): try again next launch.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [savePushToken]);

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      if (response === null) return;
      const id = response.notification.request.identifier;
      const url = response.notification.request.content.data?.url;
      if (opened.has(id) || typeof url !== "string" || !opensInApp(url)) return;
      opened.add(id);
      router.push(url as Href);
    };
    Notifications.getLastNotificationResponseAsync()
      .then(open)
      .catch(() => undefined);
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [router]);

  return null;
}

/** Before signing out: stop this phone getting the person's pushes. Never blocks signing out. */
export async function forgetThisPhone(clear: () => Promise<unknown>): Promise<void> {
  try {
    await clear();
  } catch {
    // Offline: the server forgets it when someone else signs in on this phone, or on deactivation.
  }
}
