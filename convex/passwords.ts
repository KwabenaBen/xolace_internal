import { modifyAccountCredentials } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalMutation, mutation, type MutationCtx } from "./_generated/server";
import { findUserByEmail, normalizeEmail, revokeUserSessions } from "./lib/accounts";
import { logActivity } from "./lib/activity";
import { requireAdmin } from "./lib/auth";
import { MIN_PASSWORD_LENGTH, RESET_CODE, RESET_REJECTED_MESSAGE } from "./lib/constants";
import { appError } from "./lib/errors";
import { newInviteCode, normalizeInviteCode } from "./lib/inviteCodes";

/**
 * Password reset with an admin-issued code (the user's choice, 14 Nov: no email). An admin taps
 * Reset password on someone's People card and gets a one-time code to hand over; the person
 * enters their email, the code and a new password on the sign-in screen (Forgot password?). The
 * code (8 characters, like invite codes) works once, for `RESET_CODE.hours`, and
 * `RESET_CODE.attempts` wrong tries end it; only its hash is stored. Using it signs the person out
 * everywhere. Every refusal on the reset screen reads the same (`RESET_REJECTED_MESSAGE`), so it
 * never reveals who has an account. The activity log records who issued a code and when one was
 * used, never the code; admins only see those entries.
 */

/** SHA-256 of a normalised code, as hex. */
async function hashCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Whether this email has a password to reset (demo people, for one, never signed up). */
async function hasPassword(ctx: MutationCtx, email: string): Promise<boolean> {
  const account = await ctx.db
    .query("authAccounts")
    .withIndex("providerAndAccountId", (q) =>
      q.eq("provider", "password").eq("providerAccountId", email)
    )
    .unique();
  return account !== null;
}

/** A new code for `userId`, replacing any unused one. Returns the code, shown once. */
async function issueCode(
  ctx: MutationCtx,
  userId: Id<"users">,
  issuedBy: Id<"users"> | undefined
): Promise<{ code: string; expiresAt: number }> {
  const earlier = await ctx.db
    .query("passwordResets")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .take(50);
  for (const row of earlier) {
    if (row.usedAt === undefined) await ctx.db.delete("passwordResets", row._id);
  }
  const code = newInviteCode();
  const expiresAt = Date.now() + RESET_CODE.hours * 60 * 60 * 1000;
  await ctx.db.insert("passwordResets", {
    userId,
    codeHash: await hashCode(code),
    issuedBy,
    expiresAt,
    attempts: 0,
  });
  // The code itself is never written to the activity log.
  await logActivity(ctx, {
    actorId: issuedBy,
    entityType: "user",
    entityId: userId,
    action: "user.password_reset_issued",
    after: { expiresAt, ...(issuedBy === undefined ? { source: "cli" } : {}) },
  });
  return { code, expiresAt };
}

/** Admin: a one-time password reset code for someone else on the team. */
export const issueResetCode = mutation({
  args: { userId: v.id("users") },
  returns: v.object({ code: v.string(), expiresAt: v.number() }),
  handler: async (ctx, { userId }) => {
    const admin = await requireAdmin(ctx);
    const user = await ctx.db.get("users", userId);
    if (user === null) throw appError("NOT_FOUND", "That person doesn't exist.");
    if (user._id === admin._id) {
      throw appError(
        "INVALID_ARGUMENT",
        "You're signed in, so you don't need a reset code. Another admin can issue one if you forget your password."
      );
    }
    if (!user.isActive) {
      throw appError(
        "INVALID_ARGUMENT",
        "Reactivate them first: deactivated people can't sign in."
      );
    }
    if (!(await hasPassword(ctx, user.email))) {
      throw appError("INVALID_ARGUMENT", "They haven't signed up, so they have no password yet.");
    }
    return await issueCode(ctx, user._id, admin._id);
  },
});

/**
 * CLI only: a reset code for an email, printed for the person running it, for when nobody who
 * could issue one can sign in (e.g. the only admin forgot their password).
 *
 *   bunx convex run passwords:newResetCode "{email:'coo@example.com'}"
 */
export const newResetCode = internalMutation({
  args: { email: v.string() },
  returns: v.object({ email: v.string(), code: v.string(), expiresAt: v.number() }),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const user = await findUserByEmail(ctx, email);
    if (user === null) throw appError("NOT_FOUND", `No account for ${email}.`);
    if (!user.isActive) throw appError("INVALID_ARGUMENT", `${email} is deactivated.`);
    if (!(await hasPassword(ctx, email))) {
      throw appError("INVALID_ARGUMENT", `${email} hasn't signed up, so has no password yet.`);
    }
    return { email, ...(await issueCode(ctx, user._id, undefined)) };
  },
});

/**
 * Checks a reset code and, if it's right, uses it up. Returns the user rather than throwing on a
 * wrong code, so the wrong try is counted (a thrown error would roll the count back).
 */
export const useResetCode = internalMutation({
  args: { email: v.string(), code: v.string() },
  returns: v.union(v.null(), v.object({ userId: v.id("users"), email: v.string() })),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const user = await findUserByEmail(ctx, email);
    if (user === null || !user.isActive || !(await hasPassword(ctx, email))) return null;
    const rows = await ctx.db
      .query("passwordResets")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(10);
    const now = Date.now();
    const row = rows.find((r) => r.usedAt === undefined);
    if (row === undefined || row.expiresAt < now || row.attempts >= RESET_CODE.attempts) {
      return null;
    }
    if ((await hashCode(normalizeInviteCode(args.code))) !== row.codeHash) {
      await ctx.db.patch("passwordResets", row._id, { attempts: row.attempts + 1 });
      return null;
    }
    await ctx.db.patch("passwordResets", row._id, { usedAt: now });
    return { userId: user._id, email };
  },
});

/** After a reset: signs the person out everywhere and records it (never the password). */
export const finishReset = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    await revokeUserSessions(ctx, userId);
    await logActivity(ctx, {
      actorId: userId,
      entityType: "user",
      entityId: userId,
      action: "user.password_reset",
    });
    return null;
  },
});

/**
 * Signed out, from the sign-in screen: set a new password with a code an admin issued. Like
 * sign-in itself it has no caller to check; the code is the proof. The app signs in with the new
 * password straight after.
 */
export const resetWithCode = action({
  args: { email: v.string(), code: v.string(), newPassword: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (args.newPassword.length < MIN_PASSWORD_LENGTH) {
      throw appError(
        "INVALID_ARGUMENT",
        `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`
      );
    }
    // Hashing a huge input is slow; nobody's password is this long.
    if (args.newPassword.length > 256 || args.email.length > 320 || args.code.length > 64) {
      throw appError("INVALID_ARGUMENT", RESET_REJECTED_MESSAGE);
    }
    const used = await ctx.runMutation(internal.passwords.useResetCode, {
      email: args.email,
      code: args.code,
    });
    if (used === null) throw appError("INVALID_ARGUMENT", RESET_REJECTED_MESSAGE);
    await modifyAccountCredentials(ctx, {
      provider: "password",
      account: { id: used.email, secret: args.newPassword },
    });
    await ctx.runMutation(internal.passwords.finishReset, { userId: used.userId });
    return null;
  },
});
