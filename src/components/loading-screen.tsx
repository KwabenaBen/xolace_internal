import { Spinner } from "heroui-native";
import type { JSX } from "react";
import { Text, View } from "react-native";

import { useIsOffline } from "@/components/offline-banner";

/**
 * A full-screen spinner while the app (or the signed-in area) loads. Offline it says why it's
 * waiting, since nothing can load until the connection is back.
 */
export function LoadingScreen(): JSX.Element {
  const isOffline = useIsOffline();
  return (
    <View className="flex-1 items-center justify-center gap-3 bg-background px-8">
      <Spinner />
      {isOffline ? (
        <Text accessibilityRole="alert" className="text-center text-sm text-muted">
          Waiting for a connection. Cadence needs the internet to load.
        </Text>
      ) : null}
    </View>
  );
}
