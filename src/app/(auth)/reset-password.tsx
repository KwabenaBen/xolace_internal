import { useAuthActions } from "@convex-dev/auth/react";
import { useAction } from "convex/react";
import { useRouter } from "expo-router";
import { useState, type JSX } from "react";
import { Pressable, Text } from "react-native";

import { api } from "@convex/_generated/api";
import { MIN_PASSWORD_LENGTH, RESET_CODE } from "@convex/lib/constants";

import { AuthFormScreen } from "@/components/auth/auth-form-screen";
import { AuthTextField } from "@/components/auth/auth-text-field";
import { PillButton } from "@/components/ui/pill-button";
import { WebAuthScreen } from "@/components/web/auth/web-auth";
import { getErrorMessage } from "@/lib/errors";
import { useIsDesktop } from "@/lib/use-desktop";

/**
 * Forgot password? (from Sign in): the email, the one-time reset code an admin gave you (People →
 * your card → Reset password) and a new password. The code sets the password and signs you out
 * everywhere (convex/passwords.ts); this screen then signs you in with the new one.
 */
export default function ResetPasswordScreen(): JSX.Element {
  const resetWithCode = useAction(api.passwords.resetWithCode);
  const { signIn } = useAuthActions();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The reset worked but signing straight in didn't: the code is used up, so send them to Sign in.
  const [changed, setChanged] = useState(false);
  const desktop = useIsDesktop();

  async function handleReset() {
    if (changed) {
      router.replace("/sign-in");
      return;
    }
    if (email.trim().length === 0 || code.trim().length === 0) {
      setError("Enter your email and the reset code from your admin.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your new password.`);
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await resetWithCode({ email, code, newPassword: password });
    } catch (e) {
      setError(getErrorMessage(e));
      setIsSubmitting(false);
      return;
    }
    try {
      // On success the root layout's auth guard switches to the app.
      await signIn("password", { email, password, flow: "signIn" });
    } catch {
      // The password is changed even if signing in hiccups.
      setChanged(true);
      setCode("");
      setPassword("");
      setError("Your password is changed. Sign in with it.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (desktop) {
    return (
      <WebAuthScreen
        title="Reset password"
        hint={`Ask an admin for a one-time reset code. It works once, within ${RESET_CODE.hours} hours, and signs you out everywhere else.`}
        // Once the password is changed, its message is good news, not an error.
        error={changed ? null : error}
        notice={changed ? error : null}
        busy={isSubmitting}
        fields={[
          {
            label: "Email",
            value: email,
            onChangeText: setEmail,
            placeholder: "you@company.com",
            autoComplete: "email",
            keyboardType: "email-address",
            textContentType: "emailAddress",
          },
          {
            label: "Reset code",
            value: code,
            onChangeText: setCode,
            placeholder: "Reset code",
            autoCapitalize: "characters",
            autoComplete: "one-time-code",
            textContentType: "oneTimeCode",
          },
          {
            label: "New password",
            value: password,
            onChangeText: setPassword,
            placeholder: `New password, at least ${MIN_PASSWORD_LENGTH} characters`,
            secureTextEntry: true,
            autoComplete: "new-password",
            textContentType: "newPassword",
          },
        ]}
        primary={{ label: changed ? "Go to sign in" : "Set new password", onPress: handleReset }}
        links={[{ label: "Back to sign in", onPress: () => router.replace("/sign-in") }]}
      />
    );
  }

  return (
    <AuthFormScreen
      title="Reset password"
      subtitle="Ask an admin for a one-time reset code. They make it from your card on the People page."
      error={error}
      footer={
        <Pressable
          accessibilityRole="link"
          onPress={() => router.replace("/sign-in")}
          className="items-center py-3 active:opacity-70"
        >
          <Text className="text-sm text-muted">
            Remembered it? <Text className="font-semibold text-foreground">Sign in</Text>
          </Text>
        </Pressable>
      }
    >
      <AuthTextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@company.com"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <AuthTextField
        label="Reset code"
        value={code}
        onChangeText={setCode}
        placeholder="ABCD-EFGH"
        hint={`From an admin. It works once, within ${RESET_CODE.hours} hours.`}
        autoCapitalize="characters"
        autoComplete="one-time-code"
        autoCorrect={false}
        textContentType="oneTimeCode"
        returnKeyType="next"
      />
      <AuthTextField
        label="New password"
        value={password}
        onChangeText={setPassword}
        placeholder="Choose a new password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters. You'll be signed out everywhere else.`}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleReset}
      />
      <PillButton
        label={changed ? "Go to sign in" : "Set new password"}
        onPress={handleReset}
        isLoading={isSubmitting}
      />
    </AuthFormScreen>
  );
}
