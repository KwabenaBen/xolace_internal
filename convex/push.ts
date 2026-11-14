import { v } from "convex/values";

import { internal } from "./_generated/api";
import { internalAction, internalMutation, mutation } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { appError } from "./lib/errors";
import { isExpoPushToken } from "./lib/push";

/**
 * A phone's push token (Phase 7): the app registers it after sign-in (`savePushToken`) and
 * forgets it on sign-out (`clearPushToken`); deactivating someone clears it too (users.setActive).
 * One phone per person (`users.pushToken`), and a phone belongs to one person: saving a token
 * takes it off anyone else (a shared test phone). Tokens are device plumbing, not team data, so
 * saving one writes no activity entry. Delivery is `send` (convex/lib/push.ts → queuePush).
 */

/** The signed-in person's phone: where their pushes go. */
export const savePushToken = mutation({
  args: { token: v.string() },
  returns: v.null(),
  handler: async (ctx, { token }) => {
    const user = await requireUser(ctx);
    if (!isExpoPushToken(token)) throw appError("INVALID_ARGUMENT", "That isn't a push token.");
    const holders = (await ctx.db.query("users").take(500)).filter(
      (u) => u.pushToken === token && u._id !== user._id
    );
    for (const holder of holders) await ctx.db.patch("users", holder._id, { pushToken: undefined });
    if (user.pushToken !== token) await ctx.db.patch("users", user._id, { pushToken: token });
    return null;
  },
});

/** Signing out on this phone: no more pushes to it for this person. */
export const clearPushToken = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    if (user.pushToken !== undefined) {
      await ctx.db.patch("users", user._id, { pushToken: undefined });
    }
    return null;
  },
});

/** Phones Expo says are gone (the app was deleted): stop sending to them. */
export const forgetTokens = internalMutation({
  args: { tokens: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, { tokens }) => {
    const gone = new Set(tokens);
    for (const user of await ctx.db.query("users").take(500)) {
      if (user.pushToken !== undefined && gone.has(user.pushToken)) {
        await ctx.db.patch("users", user._id, { pushToken: undefined });
      }
    }
    return null;
  },
});

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

type Ticket = { status: "ok" | "error"; details?: { error?: string } };

/**
 * Delivers queued pushes through Expo's push service, up to 100 a request. A phone Expo reports
 * as no longer registered is forgotten; other failures are logged and dropped (a missed banner is
 * not worth retrying for ever).
 */
export const send = internalAction({
  args: {
    messages: v.array(
      v.object({
        to: v.string(),
        title: v.string(),
        body: v.string(),
        url: v.optional(v.string()),
      })
    ),
  },
  returns: v.null(),
  handler: async (ctx, { messages }) => {
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      let tickets: Ticket[] = [];
      try {
        const response = await fetch(EXPO_PUSH_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(
            chunk.map((m) => ({
              to: m.to,
              title: m.title,
              body: m.body,
              sound: "default",
              data: m.url !== undefined ? { url: m.url } : {},
            }))
          ),
        });
        if (!response.ok) {
          console.error(`Expo push service answered ${response.status}`);
          continue;
        }
        tickets = ((await response.json()) as { data?: Ticket[] }).data ?? [];
      } catch (error) {
        console.error("Expo push service unreachable", error);
        continue;
      }
      // Tickets come back in the order the messages were sent.
      const gone = tickets.flatMap((ticket, index) => {
        const message = chunk[index];
        return message !== undefined &&
          ticket.status === "error" &&
          ticket.details?.error === "DeviceNotRegistered"
          ? [message.to]
          : [];
      });
      if (gone.length > 0) await ctx.runMutation(internal.push.forgetTokens, { tokens: gone });
    }
    return null;
  },
});
