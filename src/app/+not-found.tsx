import { useRouter } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useState, type JSX } from "react";

import { Screen } from "@/components/screen";
import { WebNotFound } from "@/components/web/not-found/web-not-found";
import { typography } from "@/constants/theme";
import { useIsDesktop } from "@/lib/use-desktop";

/**
 * Any address that doesn't exist. On a computer, the website's page (a night sky with a lost dot,
 * src/components/web/not-found/); everywhere else, the phone's.
 */
export default function NotFoundScreen(): JSX.Element {
  const router = useRouter();
  const desktop = useIsDesktop();
  // Kept here, so "Stay here" lasts if the window narrows to the phone page and widens again.
  const [staying, setStaying] = useState(false);

  if (desktop) return <WebNotFound staying={staying} onStay={() => setStaying(true)} />;

  return (
    <Screen title="Page not found">
      <Typography type={typography.body} color="muted">
        This page doesn&apos;t exist.
      </Typography>
      <Button onPress={() => router.replace("/")}>Go to the board</Button>
    </Screen>
  );
}
